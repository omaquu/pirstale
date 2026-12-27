// Local enamel, inset copper and independent marks for motion, armour and attack.
const signs={
 guard:['#58bced','M-12 9L-3 -10L1 -3L5 -8L13 9Z M-6 -3L-2 0L1 -3'],
 swift:['#63d8b8','M-13 -6H4C10 -6 9 -14 3 -12 M-11 0H9C15 0 15 -7 12 -7 M-8 6H2C9 6 8 14 2 12'],
 ember:['#ff844d','M0 -14Q1 -7 -7 -4L-8 -8Q-19 6 -2 12Q-8 6 0 0Q5 6 2 12Q17 7 9 -6L7 -2Z'],
 ward:['#b8b0ff','M0 -13L12 -8V0Q11 8 0 14Q-11 8 -12 0V-8Z M-6 0H6M0 -7V7'],
 oath:['#ffca60','M0 -14L4 -4L13 0L4 4L0 14L-4 4L-13 0L-4 -4Z']
};
export function sigil52(c,x,y,d,id){
 const [tone,path]=signs[id];
 c.save();c.translate(x,y);c.scale(d/48,d/48);
 const grad=c.createRadialGradient(-5,-10,1,0,1,23);
 grad.addColorStop(0,tone);grad.addColorStop(.21,tone+'aa');grad.addColorStop(.89,'#190f19');grad.addColorStop(1,'#a77836');
 c.fillStyle=grad;c.strokeStyle='#e2b16c';c.lineJoin='round';c.lineCap='round';
 c.beginPath();for(let i=0;i<8;i++){const a=i*Math.PI/4;c.lineTo(22*Math.cos(a),22*Math.sin(a))}c.closePath();c.fill();c.stroke();
 const shape=new Path2D(path);c.lineWidth=4;c.strokeStyle='#121224';c.stroke(shape);
 c.strokeStyle='#fff3cb';c.lineWidth=2;c.stroke(shape);c.restore();
}
