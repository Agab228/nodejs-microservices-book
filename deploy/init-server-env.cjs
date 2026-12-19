const fs=require('fs'),path=require('path'),crypto=require('crypto');
const root=path.resolve(__dirname,'..');
const parse=s=>Object.fromEntries(s.split(/\r?\n/).filter(x=>x&&!x.startsWith('#')&&x.includes('=')).map(x=>{const i=x.indexOf('=');return[x.slice(0,i),x.slice(i+1)]}));
const file=path.join(root,'.env');const env=fs.existsSync(file)?parse(fs.readFileSync(file,'utf8')):{};
for(const key of ['POSTGRES_PASSWORD','REDIS_PASSWORD','JWT_ACCESS_SECRET','JWT_REFRESH_SECRET'])if(!env[key]||env[key]==='CHANGE_ME')env[key]=crypto.randomBytes(36).toString('base64url');
env.POSTGRES_USER='postgres';fs.writeFileSync(file,Object.entries(env).map(([k,v])=>k+'='+v).join('\n')+'\n',{mode:0o600});
for(const s of ['account','auth','transaction']){const p=path.join(root,s,'.env');if(fs.existsSync(p))continue;const values=parse(fs.readFileSync(path.join(root,s,'.env.example'),'utf8'));for(const k of Object.keys(values))if(values[k]==='CHANGE_ME')values[k]=k==='DB_PASSWORD'?env.POSTGRES_PASSWORD:env[k];fs.writeFileSync(p,Object.entries(values).map(([k,v])=>k+'='+v).join('\n')+'\n',{mode:0o600});}
console.log('Server environment initialized; secrets were not printed.');
