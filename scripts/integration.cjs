const assert=require('node:assert/strict');
const {randomUUID,randomInt}=require('node:crypto');
const fs=require('node:fs');const path=require('node:path');
const {Client}=require('pg');const {Kafka}=require('kafkajs');
const envFile=path.join(__dirname,'../.env');
const env=fs.existsSync(envFile)?require('dotenv').parse(fs.readFileSync(envFile)):process.env;
const reportDir=process.env.BOOK_REPORT_DIR||path.join(__dirname,'../../reports');
const A=process.env.ACCOUNT_API||'http://127.0.0.1:9000/api/account', H=process.env.AUTH_API||'http://127.0.0.1:9001/api/auth', T=process.env.TRANSACTION_API||'http://127.0.0.1:9002/api/transaction';
const checks=[];const delay=ms=>new Promise(r=>setTimeout(r,ms));
async function request(base,url='',method='GET',body,status=200){
 const res=await fetch(base+url,{method,headers:body?{'content-type':'application/json'}:{},body:body?JSON.stringify(body):undefined,signal:AbortSignal.timeout(10000)});
 const text=await res.text();assert.equal(res.status,status,method+' '+url+' '+text);
 return text?JSON.parse(text):null;
}
function pass(name){checks.push({name,status:'passed'});console.log('PASS '+name);}
async function tx(userId,amount,transactionType,recipient){return request(T,'','POST',{userId,amount,transactionType,...(recipient?{recipient}:{})},201);}
async function settled(id){for(let i=0;i<200;i++){const t=await request(T,'/'+id);if(t.status!=='IN_PROGRESS')return t;await delay(100);}throw Error('Saga timeout '+id);}
async function balance(id){return (await request(A,'/user/'+id)).balance;}
(async()=>{
 for(const [name,base] of [['account',A],['auth',H],['transaction',T]]){await request(base,'/health');await request(base,'/docs-json');pass(name+' health and OpenAPI');}
 const tag=randomUUID().slice(0,8), password='Test-'+randomUUID();
 const user={login:'alice-'+tag,password,phone:String(randomInt(1000000000,9999999999)),firstName:'Алиса',lastName:'Тестовая',email:'alice@example.test'};
 const alice=await request(A,'/user','POST',user,201);
 const bob=await request(A,'/user','POST',{...user,login:'bob-'+tag,phone:String(randomInt(1000000000,9999999999))},201);
 assert.equal(alice.balance,'0');assert.ok(!('passwordHash' in alice));assert.ok(!('passwordSalt' in await request(A,'/user/'+alice.userId)));pass('create users, initial balance, no password data in responses');
 await request(A,'/user','POST',user,409);pass('duplicate login or phone rejected');
 await request(A,'/user','POST',{...user,login:'invalid-'+tag,phone:'bad'},400);
 await request(A,'/user','POST',{...user,admin:true},400);pass('DTO validation and unknown property rejection');
 let jwt=await request(H,'/login','POST',{login:user.login,password},201);assert.ok(jwt.access&&jwt.refresh);
 await request(H,'/login','POST',{login:user.login,password:'wrong'},401);
 await request(H,'/login','POST',{login:'missing-'+tag,password},401);
 assert.ok((await request(H,'/refresh/token','POST',{refresh:jwt.refresh},201)).access);
 await request(H,'/refresh/token','POST',{refresh:'broken'},401);
 await request(H,'/refresh/token','POST',{refresh:jwt.access},401);pass('login, wrong password, refresh and access/refresh separation');
 assert.equal((await request(A,'/user?userIds='+alice.userId+'&take=1')).total,1);
 await request(A,'/user?take=-1','GET',null,400);pass('query filters and pagination validation');
 const deposit=await tx(alice.userId,'10000','DEPOSIT');assert.equal((await settled(deposit.id)).status,'COMPLETED');assert.equal(await balance(alice.userId),'10000');pass('deposit through Kafka');
 const withdrawal=await tx(alice.userId,'2000','WITHDRAWL');assert.equal((await settled(withdrawal.id)).status,'COMPLETED');assert.equal(await balance(alice.userId),'8000');pass('withdrawal through Kafka');
 const failed=await tx(alice.userId,'9000','WITHDRAWL');assert.equal((await settled(failed.id)).status,'FAILED');assert.equal(await balance(alice.userId),'8000');pass('insufficient funds leave balance intact');
 const transfer=await tx(alice.userId,'3000','TRANSFER',bob.userId);assert.equal((await settled(transfer.id)).status,'COMPLETED');assert.equal(await balance(alice.userId),'5000');assert.equal(await balance(bob.userId),'3000');pass('transfer debit then credit');
 const compensation=await tx(alice.userId,'1000','TRANSFER',randomUUID());const compensated=await settled(compensation.id);assert.equal(compensated.status,'FAILED');assert.equal(compensated.step,'COMPENSATE');assert.equal(await balance(alice.userId),'5000');pass('failed recipient compensated by Saga');
 const race=await Promise.all([tx(alice.userId,'4000','WITHDRAWL'),tx(alice.userId,'4000','WITHDRAWL')]);
 const results=await Promise.all(race.map(t=>settled(t.id)));assert.deepEqual(results.map(x=>x.status).sort(),['COMPLETED','FAILED']);assert.equal(await balance(alice.userId),'1000');pass('concurrent withdrawals serialize without overdraft');
 const kafka=new Kafka({clientId:'integration',brokers:(process.env.TEST_KAFKA_BROKERS||'127.0.0.1:29092').split(','),logLevel:1}),producer=kafka.producer();await producer.connect();
 const duplicate={transactionId:deposit.id,userId:alice.userId,amount:'10000',transactionType:'DEPOSIT',step:'SINGLE'};
 await producer.send({topic:'TransactionSaved',messages:[{value:JSON.stringify(duplicate)},{value:JSON.stringify(duplicate)}]});
 await producer.disconnect();await delay(1500);assert.equal(await balance(alice.userId),'1000');pass('Kafka redelivery cannot apply a balance change twice');
 const big='900719925474099312345';await settled((await tx(bob.userId,big,'DEPOSIT')).id);assert.equal(await balance(bob.userId),(BigInt(big)+3000n).toString());pass('amounts larger than Number.MAX_SAFE_INTEGER stay exact');
 for(const amount of ['-1','0','1.5','1e3',''])await request(T,'','POST',{userId:alice.userId,amount,transactionType:'DEPOSIT'},400);
 await request(T,'','POST',{userId:alice.userId,amount:'1',transactionType:'TRANSFER'},400);
 await request(T,'','POST',{userId:alice.userId,recipient:alice.userId,amount:'1',transactionType:'TRANSFER'},400);pass('invalid amounts and transfer parameters rejected');
 const journal=new Client({host:process.env.TEST_DB_HOST||'127.0.0.1',port:Number(process.env.TEST_DB_PORT||15432),user:'postgres',password:env.POSTGRES_PASSWORD||env.DB_PASSWORD,database:'transaction-db'});await journal.connect();
 const entries=await journal.query('SELECT amount FROM ledger_entry WHERE transaction_id=$1',[transfer.id]);assert.equal(entries.rows.length,2);assert.equal(entries.rows.reduce((a,x)=>a+BigInt(x.amount),0n),0n);
 assert.equal((await journal.query('SELECT count(*) FROM ledger_entry WHERE transaction_id=$1',[compensation.id])).rows[0].count,'0');await journal.end();pass('SQL transfer journal contains two atomic, balanced entries');
 const newPassword='New-'+randomUUID();await request(A,'/user/'+alice.userId,'PATCH',{password:newPassword,firstName:'Алиса обновлена'});
 await request(H,'/login','POST',{login:user.login,password},401);jwt=await request(H,'/login','POST',{login:user.login,password:newPassword},201);pass('password update rehashes credentials');
 await request(A,'/user/'+alice.userId,'DELETE',null,200);await request(A,'/user/'+alice.userId,'GET',null,404);
 await request(H,'/refresh/token','POST',{refresh:jwt.refresh},404);assert.equal((await request(A,'/user?login='+user.login)).total,0);pass('soft deletion hides user and prevents refresh');
 const report={timestamp:new Date().toISOString(),status:'passed',total:checks.length,checks,examples:{aliceId:alice.userId,bobId:bob.userId,transferId:transfer.id,compensationId:compensation.id}};
 fs.mkdirSync(reportDir,{recursive:true});fs.writeFileSync(path.join(reportDir,'integration.json'),JSON.stringify(report,null,2));
 console.log('All '+checks.length+' integration checks passed.');
})().catch(error=>{console.error(error);fs.mkdirSync(reportDir,{recursive:true});fs.writeFileSync(path.join(reportDir,'integration.json'),JSON.stringify({status:'failed',error:error.message,checks},null,2));process.exitCode=1;});
