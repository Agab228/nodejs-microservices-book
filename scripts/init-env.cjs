const fs=require('fs'),path=require('path'),crypto=require('crypto'),{parseEnv}=require('node:util');
const root=path.resolve(__dirname,'..'),file=path.join(root,'.env');
const env=fs.existsSync(file)?parseEnv(fs.readFileSync(file,'utf8')):{};
for(const key of ['POSTGRES_PASSWORD','REDIS_PASSWORD','JWT_ACCESS_SECRET','JWT_REFRESH_SECRET'])if(!env[key]||env[key]==='CHANGE_ME')env[key]=crypto.randomBytes(32).toString('base64url');
env.POSTGRES_USER='postgres';fs.writeFileSync(file,Object.entries(env).map(([k,v])=>k+'='+v).join('\n')+'\n');
for(const service of ['account','auth','transaction']){
 const target=path.join(root,service,'.env');if(fs.existsSync(target))continue;
 const sample=parseEnv(fs.readFileSync(path.join(root,service,'.env.example'),'utf8'));
 for(const key of Object.keys(sample))if(sample[key]==='CHANGE_ME')sample[key]=key==='DB_PASSWORD'?env.POSTGRES_PASSWORD:env[key];
 fs.writeFileSync(target,Object.entries(sample).map(([k,v])=>k+'='+v).join('\n')+'\n');
}
console.log('Development env files ready. Existing service configurations preserved.');
