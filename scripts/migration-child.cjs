
const path=require('path'),fs=require('fs'),assert=require('node:assert/strict');
const [service,database]=process.argv.slice(2),root=path.resolve(__dirname,'..');
Object.assign(process.env,require('dotenv').parse(fs.readFileSync(path.join(root,service,'.env'))),{DB_DATABASE:database});
process.chdir(path.join(root,service));
(async()=>{
 const source=require(path.join(root,service,'dist/config/orm.datasource.js')).default;await source.initialize();
 const applied=await source.runMigrations();assert.equal(applied.length,service==='account'?5:1);
 for(let i=0;i<applied.length;i++)await source.undoLastMigration();
 assert.equal((await source.query('SELECT count(*) FROM database_migrations'))[0].count,'0');
 assert.equal((await source.query("SELECT count(*) FROM information_schema.tables WHERE table_name=$1",[service==='account'?'user':'transaction']))[0].count,'0');
 assert.equal((await source.runMigrations()).length,applied.length);await source.destroy();console.log(service+': migration up/down/up PASSED');
})().catch(e=>{console.error(e);process.exitCode=1;});
