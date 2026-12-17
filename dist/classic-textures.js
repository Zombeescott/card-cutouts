const colors={
 W:['#786b4c','#ddcfaa'],U:['#385b72','#d4dfe0'],B:['#4a4350','#c9c1bc'],
 R:['#854f3c','#e2c5ac'],G:['#4c6245','#d2d9bb'],Gold:['#786442','#ded2a9'],
 Artifact:['#5b6263','#d4d2c7'],Land:['#75644c','#ded0ac'],Colourless:['#66605c','#d8d1c0']
};
const cache=new Map();

// These printable panels evoke the old frame's colored bands and parchment box;
// they are not cropped from any card or presented as exact frame reproductions.
export function classicTexture(color,role){
 const key=`${color}:${role}`;if(cache.has(key))return cache.get(key);
 const [band,paper]=colors[color]||colors.Colourless,light=role==='rules'||role==='stats';
 const base=light?paper:band,shadow=light?'#a49a82':'#211e1a',highlight=light?'#fff6da':'#c9b486';
 const height=role==='rules'?360:120;
 const svg=`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 ${height}" preserveAspectRatio="none"><defs><linearGradient id="wash" x2=".9" y2="1"><stop stop-color="${highlight}"/><stop offset=".23" stop-color="${base}"/><stop offset=".85" stop-color="${base}"/><stop offset="1" stop-color="${shadow}"/></linearGradient><filter id="grain"><feTurbulence type="fractalNoise" baseFrequency=".35" numOctaves="3" seed="7" stitchTiles="stitch"/><feColorMatrix type="saturate" values="0"/></filter></defs><rect width="600" height="${height}" fill="url(#wash)"/><rect width="600" height="${height}" filter="url(#grain)" opacity="${light?'.12':'.18'}"/><rect x="2" y="2" width="596" height="${height-4}" fill="none" stroke="${light?shadow:highlight}" stroke-opacity=".75" stroke-width="4"/><path d="M8 ${height-11}H592" stroke="${light?'#f8efd2':'#111917'}" stroke-opacity=".45" stroke-width="5"/></svg>`;
 const url=`data:image/svg+xml,${encodeURIComponent(svg)}`;cache.set(key,url);return url;
}
