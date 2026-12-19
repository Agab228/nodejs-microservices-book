const fs=require('fs'),path=require('path'),YAML=require('yaml'),dotenv=require('dotenv');
const root=path.resolve(__dirname,'..'), env=dotenv.parse(fs.readFileSync(path.join(root,'.env')));
const stringData=Object.fromEntries(['POSTGRES_PASSWORD','REDIS_PASSWORD','JWT_ACCESS_SECRET','JWT_REFRESH_SECRET'].map(k=>[k,env[k]]));
fs.writeFileSync(path.join(root,'k8s/secret.local.yaml'),YAML.stringify({apiVersion:'v1',kind:'Secret',metadata:{name:'book-secrets',namespace:'nodejs-book'},type:'Opaque',stringData}));
console.log('Generated k8s/secret.local.yaml; excluded from Git.');
