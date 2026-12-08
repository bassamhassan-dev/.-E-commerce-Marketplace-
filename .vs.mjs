import fs from 'node:fs';
const BASE='https://dokkan-cqum.onrender.com';
const img = fs.readFileSync(process.argv[2] || 'client/public/seed/' + fs.readdirSync('client/public/seed')[0]).toString('base64');
const login = await fetch(BASE+'/api/v1/auth/login',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({email:'customer@example.com',password:'Customer12345'})});
const lj = await login.json().catch(()=>null);
console.log('login', login.status, Object.keys(lj||{}));
const token = lj?.data?.accessToken || lj?.data?.token || lj?.accessToken;
if(!token){ console.log('no token', JSON.stringify(lj).slice(0,200)); process.exit(0); }
const r = await fetch(BASE+'/api/v1/search/by-image',{method:'POST',headers:{'content-type':'application/json',authorization:'Bearer '+token},body:JSON.stringify({image:img,mimeType:'image/jpeg'})});
const t = await r.text();
console.log('by-image', r.status, t.slice(0,400));
