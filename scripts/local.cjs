const fs=require('node:fs');
const path=require('node:path');
const net=require('node:net');
const {spawn,execFileSync}=require('node:child_process');
const {Client}=require('pg');
const {Kafka}=require('kafkajs');
const dotenv=require('dotenv');
const root=path.resolve(__dirname,'..'), home=path.resolve(root,'..');
const tools=path.join(home,'tools'), runtime=path.join(home,'runtime');
fs.mkdirSync(runtime,{recursive:true});fs.mkdirSync(path.join(runtime,'logs'),{recursive:true});
const env=dotenv.parse(fs.readFileSync(path.join(root,'.env')));
const pidfile=path.join(runtime,'pids.json');
let pids=fs.existsSync(pidfile)?JSON.parse(fs.readFileSync(pidfile)):{};
const save=()=>fs.writeFileSync(pidfile,JSON.stringify(pids,null,2));
const delay=ms=>new Promise(r=>setTimeout(r,ms));
function launch(name,cmd,args,cwd=root,extra={}) {
 const out=fs.openSync(path.join(runtime,'logs',name+'.log'),'a');
 const child=spawn(cmd,args,{cwd,detached:true,windowsHide:true,stdio:['ignore',out,out],env:{...process.env,...extra}});
 child.unref();fs.closeSync(out);pids[name]=child.pid;save();console.log('Started '+name);
}
function isOpen(port) {return new Promise(resolve=>{const s=net.connect({host:'127.0.0.1',port});s.on('connect',()=>{s.destroy();resolve(true)});s.on('error',()=>resolve(false));});}
async function waitPort(port,seconds=60) {for(let n=0;n<seconds*2;n++){if(await isOpen(port))return;await delay(500);}throw Error('Port '+port+' did not become ready; see runtime/logs');}
async function start() {
 if(await isOpen(9000) && !pids.account) throw Error('Port 9000 is occupied by a different application');
 const pg=await import('@embedded-postgres/windows-x64');
 const pgdata=path.join(runtime,'postgres-data');
 if(!fs.existsSync(path.join(pgdata,'PG_VERSION'))){
  const pw=path.join(runtime,'init-password');fs.writeFileSync(pw,env.POSTGRES_PASSWORD);
  try {execFileSync(pg.initdb,['-D',pgdata,'-U','postgres','--auth=scram-sha-256','--encoding=UTF8','--locale=C','--pwfile='+pw],{windowsHide:true,stdio:'pipe'});}
  finally {fs.unlinkSync(pw);}
 }
 if(!await isOpen(15432))launch('postgres',pg.postgres,['-D',pgdata,'-p','15432','-h','127.0.0.1']);
 await waitPort(15432);
 const dbconfig={host:'127.0.0.1',port:15432,user:'postgres',password:env.POSTGRES_PASSWORD,database:'postgres'};
 let db; for(let retry=0;;retry++){db=new Client(dbconfig);try{await db.connect();break;}catch(e){await db.end().catch(()=>{});if(retry>30)throw e;await delay(200);}}
 for(const name of ['account-db','transaction-db']) {
  const {rows}=await db.query('SELECT 1 FROM pg_database WHERE datname=$1',[name]);
  if(!rows.length)await db.query('CREATE DATABASE "'+name+'"');
 }
 await db.end();
 const redisdata=path.join(runtime,'redis-data');fs.mkdirSync(redisdata,{recursive:true});
 const redisconf=path.join(runtime,'redis.conf');
 fs.writeFileSync(redisconf,`bind 127.0.0.1\nport 16379\nrequirepass ${env.REDIS_PASSWORD}\ndir "${redisdata.replaceAll('\\','/')}"\nappendonly yes\nmaxmemory 64mb\nmaxmemory-policy allkeys-lru\n`.replaceAll('\\n','\n'));
 if(!await isOpen(16379))launch('redis',path.join(tools,'redis','redis-server.exe'),[redisconf]);
 await waitPort(16379);
 const kafkaDir=path.join(tools,'kafka_2.13-3.9.1'),kafkaData=path.join(runtime,'kafka-data');
 fs.mkdirSync(kafkaData,{recursive:true});
 const props=path.join(runtime,'kafka.properties');
 fs.writeFileSync(props,[
  'process.roles=broker,controller','node.id=1','controller.quorum.voters=1@127.0.0.1:29093',
  'listeners=PLAINTEXT://127.0.0.1:29092,CONTROLLER://127.0.0.1:29093','advertised.listeners=PLAINTEXT://127.0.0.1:29092',
  'controller.listener.names=CONTROLLER','listener.security.protocol.map=CONTROLLER:PLAINTEXT,PLAINTEXT:PLAINTEXT',
  'inter.broker.listener.name=PLAINTEXT','offsets.topic.replication.factor=1','transaction.state.log.replication.factor=1',
  'transaction.state.log.min.isr=1','group.initial.rebalance.delay.ms=0','num.partitions=3',
  'log.dirs='+kafkaData.replaceAll('\\','/'),'log.retention.hours=24',
 ].join('\n'));
 const cp=path.join(kafkaDir,'libs','*');
 const java=process.env.JAVA_EXE||path.join(tools,'java','bin','java.exe');
 const logconf='-Dlog4j.configuration=file:'+path.join(kafkaDir,'config','log4j.properties').replaceAll('\\','/');
 if(!fs.existsSync(path.join(kafkaData,'meta.properties')))
  execFileSync(java,['-cp',cp,logconf,'kafka.tools.StorageTool','format','-t',require('node:crypto').randomBytes(16).toString('base64url'),'-c',props],{windowsHide:true,stdio:'pipe'});
 if(!await isOpen(29092)) launch('kafka',java,['-Xms256m','-Xmx512m','-cp',cp,logconf,'kafka.Kafka',props],runtime);
 await waitPort(29092,90);
 const kafka=new Kafka({clientId:'book-setup',brokers:['127.0.0.1:29092'],logLevel:1});const admin=kafka.admin();await admin.connect();
 await admin.createTopics({waitForLeaders:true,topics:['TransactionSaved','BalanceChanged'].map(topic=>({topic,numPartitions:3,replicationFactor:1}))});await admin.disconnect();
 for(const service of ['account','auth','transaction']){
  const port={account:9000,auth:9001,transaction:9002}[service];
  if(!await isOpen(port)) launch(service,process.execPath,[path.join(root,service,'dist','main.js')],path.join(root,service));
  await waitPort(port);
 }
 console.log('Ready. Swagger: http://127.0.0.1:9000/api/account/docs | :9001/api/auth/docs | :9002/api/transaction/docs');
}
async function stop() {
 const pg=await import('@embedded-postgres/windows-x64');
 for(const name of ['transaction','auth','account','kafka','redis']){
  const pid=pids[name];if(!pid)continue;
  // Verify ownership before terminating a saved PID, which Windows may have reused.
  const escaped=home.replaceAll("'","''");
  const ps=`$p=Get-CimInstance Win32_Process -Filter 'ProcessId = ${Number(pid)}'; if($p -and $p.CommandLine -and $p.CommandLine.Contains('${escaped}')) {Stop-Process -Id ${Number(pid)} -ErrorAction SilentlyContinue}`;
  execFileSync('powershell.exe',['-NoProfile','-NonInteractive','-Command',ps],{windowsHide:true,stdio:'pipe'});
  delete pids[name];
 }
 try{execFileSync(pg.pg_ctl,['-D',path.join(runtime,'postgres-data'),'stop','-m','fast'],{windowsHide:true,stdio:'pipe'});}catch{}
 delete pids.postgres;save();console.log('Stopped local book services. Data retained on F.');
}
(process.argv[2]==='stop'?stop():start()).catch(e=>{console.error(e.message);if(e.stderr)console.error(e.stderr.toString());process.exitCode=1;});
