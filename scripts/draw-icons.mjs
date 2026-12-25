// Draws the app and menu bar icons from the real 3D model. Run with: npm run icons
import fs from 'node:fs'; import path from 'node:path';
const out = path.join(process.cwd(), 'assets');
export default async function ({ app, win }) {
  await new Promise((r) => setTimeout(r, 3500)); const js = (c) => win.webContents.executeJavaScript(c); const save = (n, url) => fs.writeFileSync(path.join(out, n), Buffer.from(url.split(',')[1], 'base64'));
  save('icon.png', await js(`(async()=>{const im=new Image();im.src=__office.stage.portrait({color:'clay',hat:'crown'},1400);await im.decode();const c=document.createElement('canvas');c.width=c.height=1024;const g=c.getContext('2d');g.beginPath();g.roundRect(100,100,824,824,185);g.fillStyle='#2C6359';g.fill();g.save();g.clip();g.fillStyle='#D9A35F';g.fillRect(100,690,824,240);g.fillStyle='#1F4B43';g.fillRect(100,676,824,18);g.fillStyle='rgba(30,12,20,.22)';g.beginPath();g.ellipse(512,812,250,40,0,0,7);g.fill();g.restore();g.drawImage(im,122,118,780,780);return c.toDataURL()})()`));
  for (const [n, k] of [['trayTemplate.png', 1], ['trayTemplate@2x.png', 2]]) save(n, await js(`(()=>{const c=document.createElement('canvas');c.width=c.height=18*${k};const g=c.getContext('2d');g.scale(${k},${k});g.fillStyle='#000';g.beginPath();g.moveTo(3,7);g.lineTo(2.6,1.6);g.lineTo(6,4.2);g.lineTo(9,0.8);g.lineTo(12,4.2);g.lineTo(15.4,1.6);g.lineTo(15,7);g.closePath();g.fill();g.beginPath();g.roundRect(2.6,8,12.8,7,1.6);g.roundRect(0.6,10,3,2.6,0.8);g.roundRect(14.4,10,3,2.6,0.8);g.fill();g.fillRect(4,14.5,2,2.8);g.fillRect(12,14.5,2,2.8);g.globalCompositeOperation='destination-out';g.fillRect(5.6,9.8,1.5,2.9);g.fillRect(10.9,9.8,1.5,2.9);return c.toDataURL()})()`));
  app.quit(); setTimeout(() => process.exit(0), 1000);
}
