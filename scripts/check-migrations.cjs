
const fs=require('fs'),path=require('path'),assert=require('node:assert/strict');
const {Client}=require('pg');const {execFileSync}=require('child_process');
const root=path.resolve(__dirname,'..'),env=require('dotenv').parse(fs.readFileSync(path.join(root,'.env')));
(async()=>{
 const db=new Client({host:'127.0.0.1',port:15432,user:'postgres',password:env.POSTGRES_PASSWORD,database:'postgres'});await db.connect();
 const results=[];
 for(const service of ['account','transaction']){
  const name='migration_check_'+service+'_'+Date.now();await db.query('CREATE DATABASE "'+name+'"');
  try {const output=execFileSync(process.execPath,[path.join(__dirname,'migration-child.cjs'),service,name],{cwd:root,windowsHide:true,encoding:'utf8'});console.log(output.trim());results.push({service,result:'passed'});}
  finally {await db.query('DROP DATABASE "'+name+'" WITH (FORCE)');}
 }
 await db.end();fs.writeFileSync(path.resolve(root,'../reports/migrations.json'),JSON.stringify({status:'passed',results},null,2));
})().catch(e=>{console.error(e.message);process.exitCode=1;});
