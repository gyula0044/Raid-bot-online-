const fs=require('node:fs'),path=require('node:path');
const {SlashCommandBuilder,EmbedBuilder,ActionRowBuilder,ButtonBuilder,ButtonStyle,PermissionFlagsBits}=require('discord.js');
const DIR=process.env.DATA_DIR||'/data';fs.mkdirSync(DIR,{recursive:true});
const FILE=path.join(DIR,'casino.json');
const START=10000,DAILY=1000;
const read=()=>{try{return JSON.parse(fs.readFileSync(FILE,'utf8'))}catch{return {guilds:{}}}};
let db=read();db.guilds||(db.guilds={});
function save(){const t=FILE+'.tmp';fs.writeFileSync(t,JSON.stringify(db,null,2));fs.renameSync(t,FILE)}
function gd(id){return db.guilds[id]||(db.guilds[id]={players:{},tables:{},settings:{enabled:true}})}
function player(g,u){const x=gd(g);return x.players[u]||(x.players[u]={balance:START,lastDaily:0,games:0,wins:0,losses:0,net:0})}
const fmt=n=>Math.max(0,Math.floor(n)).toLocaleString('hu-HU');
const emb=(title,desc,color=0xD4AF37)=>new EmbedBuilder().setColor(color).setTitle(title).setDescription(desc).setFooter({text:'ROB RUN HUNGARY • Ingyenes virtuális kreditek'});
const panel=[
 new ActionRowBuilder().addComponents(
  new ButtonBuilder().setCustomId('casino:slot').setLabel('Slot').setEmoji('🎰').setStyle(ButtonStyle.Primary),
  new ButtonBuilder().setCustomId('casino:roulette').setLabel('Rulett').setEmoji('🎡').setStyle(ButtonStyle.Primary),
  new ButtonBuilder().setCustomId('casino:blackjack').setLabel('Blackjack').setEmoji('🃏').setStyle(ButtonStyle.Primary),
  new ButtonBuilder().setCustomId('casino:dice').setLabel('Kocka').setEmoji('🎲').setStyle(ButtonStyle.Primary),
  new ButtonBuilder().setCustomId('casino:coin').setLabel('Fej/írás').setEmoji('🪙').setStyle(ButtonStyle.Secondary)),
 new ActionRowBuilder().addComponents(
  new ButtonBuilder().setCustomId('casino:profile').setLabel('Profilom').setEmoji('👤').setStyle(ButtonStyle.Secondary),
  new ButtonBuilder().setCustomId('casino:daily').setLabel('Napi bónusz').setEmoji('🎁').setStyle(ButtonStyle.Success),
  new ButtonBuilder().setCustomId('casino:top').setLabel('Toplista').setEmoji('🏆').setStyle(ButtonStyle.Secondary),
  new ButtonBuilder().setCustomId('casino:table').setLabel('Többjátékos asztal').setEmoji('👥').setStyle(ButtonStyle.Success))
];
const casinoCommands=[
 new SlashCommandBuilder().setName('kaszino-panel').setDescription('Nyilvános kaszinópanel'),
 new SlashCommandBuilder().setName('kaszino-egyenleg').setDescription('Saját kredit-egyenleg'),
 new SlashCommandBuilder().setName('kaszino-admin').setDescription('Kaszinó adminisztráció')
 .addSubcommand(s=>s.setName('egyenleg').setDescription('Játékos kreditjének módosítása')
  .addUserOption(o=>o.setName('tag').setDescription('Játékos').setRequired(true))
  .addIntegerOption(o=>o.setName('osszeg').setDescription('Pozitív vagy negatív összeg').setRequired(true).setMinValue(-1000000).setMaxValue(1000000))
  .addStringOption(o=>o.setName('indok').setDescription('Indok').setRequired(true).setMaxLength(200)))
 .addSubcommand(s=>s.setName('statusz').setDescription('Kaszinó be/ki kapcsolása')
  .addBooleanOption(o=>o.setName('aktiv').setDescription('Aktív legyen?').setRequired(true)))
];
async function play(i,kind){
 const p=player(i.guildId,i.user.id),stake=100;
 if(p.balance<stake)return i.reply({content:'Nincs elég kredited. Vedd fel a napi bónuszt!',ephemeral:true});
 p.balance-=stake;p.games++;let win=false,payout=0,title='',desc='';
 if(kind==='slot'){
  const sy=['🍒','🍋','🍇','🔔','💎','7️⃣'],r=[0,1,2].map(()=>sy[Math.floor(Math.random()*sy.length)]);
  win=r.every(x=>x===r[0])||new Set(r).size===2;payout=r.every(x=>x===r[0])?(r[0]==='7️⃣'?2500:1000):(win?250:0);
  title='🎰 Slot';desc=r.join('  ')+'\n'+(payout?'Nyeremény: **'+fmt(payout)+' kredit**':'Most nem nyertél.');
 }else if(kind==='roulette'){
  const n=Math.floor(Math.random()*37);win=n!==0&&n%2===0;payout=win?190:0;title='🎡 Rulett';
  desc='A kerék száma: **'+n+'**. A téted a pirosra szólt.\n'+(win?'Nyertél!':'Most nem nyertél.');
 }else if(kind==='dice'){
  const a=1+Math.floor(Math.random()*6),b=1+Math.floor(Math.random()*6);win=a+b>=8;payout=win?190:0;title='🎲 Kocka';desc='Dobás: **'+a+' + '+b+' = '+(a+b)+'**\n'+(win?'Nyertél!':'Most nem nyertél.');
 }else if(kind==='coin'){
  const side=Math.random()<.5?'FEJ':'ÍRÁS';win=side==='FEJ';payout=win?190:0;title='🪙 Fej vagy írás';desc='Eredmény: **'+side+'**. Választásod: **FEJ**.\n'+(win?'Nyertél!':'Most nem nyertél.');
 }else{
  const card=()=>2+Math.floor(Math.random()*10),you=card()+card(),dealer=card()+card(),tie=you===dealer;
  win=you<=21&&(dealer>21||you>dealer);payout=win?190:(tie?100:0);title='🃏 Blackjack';
  desc='A te lapjaid: **'+you+'**\nOsztó: **'+dealer+'**\n'+(win?'Nyertél!':tie?'Döntetlen, a tét visszajár.':'Az osztó nyert.');
 }
 p.balance+=payout;if(payout>stake)p.wins++;else if(payout<stake)p.losses++;p.net+=payout-stake;save();
 return i.reply({embeds:[emb(title,desc+'\n\nTét: **100 kredit**\nEgyenleg: **'+fmt(p.balance)+' kredit**',win?0x3BA55D:0xD4AF37)],ephemeral:true});
}
async function handleCasinoInteraction(i){
 if(!i.guildId)return false;
 if(i.isChatInputCommand()){
  if(i.commandName==='kaszino-panel'){
   const g=gd(i.guildId);if(g.settings.enabled===false){await i.reply({content:'A kaszinó jelenleg szünetel.',ephemeral:true});return true}
   player(i.guildId,i.user.id);save();
   await i.reply({embeds:[emb('🎰 ROB RUN HUNGARY CASINO','Üdvözlünk a virtuális kaszinóban!\n\nVálassz játékot az alábbi gombokkal.\nKezdő egyenleg: **10 000 kredit**\nMinden kredit ingyenes, nem vásárolható és nem váltható pénzre.')],components:panel});return true;
  }
  if(i.commandName==='kaszino-egyenleg'){const p=player(i.guildId,i.user.id);save();await i.reply({embeds:[emb('💰 Egyenleg','Rendelkezésre áll: **'+fmt(p.balance)+' kredit**.')],ephemeral:true});return true}
  if(i.commandName==='kaszino-admin'){
   if(!i.memberPermissions?.has(PermissionFlagsBits.Administrator)&&!i.memberPermissions?.has(PermissionFlagsBits.ManageGuild)){await i.reply({content:'Ehhez admin jogosultság szükséges.',ephemeral:true});return true}
   const g=gd(i.guildId),sub=i.options.getSubcommand();
   if(sub==='egyenleg'){const target=i.options.getUser('tag',true),amount=i.options.getInteger('osszeg',true),reason=i.options.getString('indok',true),p=player(i.guildId,target.id);
    if(p.balance+amount<0){await i.reply({content:'Az egyenleg nem lehet negatív.',ephemeral:true});return true}
    p.balance+=amount;save();await i.reply({content:target+' egyenlege módosítva: **'+(amount>=0?'+':'-')+fmt(Math.abs(amount))+' kredit**.\nIndok: '+reason,ephemeral:true});return true}
   if(sub==='statusz'){g.settings.enabled=i.options.getBoolean('aktiv',true);save();await i.reply({content:'Kaszinó '+(g.settings.enabled?'bekapcsolva.':'kikapcsolva.'),ephemeral:true});return true}
  }
  return false;
 }
 if(!i.isButton()||!i.customId.startsWith('casino:'))return false;
 const action=i.customId.slice(7),g=gd(i.guildId);
 if(g.settings.enabled===false){await i.reply({content:'A kaszinó jelenleg szünetel.',ephemeral:true});return true}
 if(['slot','roulette','blackjack','dice','coin'].includes(action)){await play(i,action);return true}
 if(action==='profile'){const p=player(i.guildId,i.user.id);save();await i.reply({embeds:[emb('👤 Kaszinóprofil','Játékos: **'+i.user.username+'**\nEgyenleg: **'+fmt(p.balance)+' kredit**\nJátékok: **'+p.games+'**\nGyőzelmek: **'+p.wins+'**\nVereségek: **'+p.losses+'**\nNettó eredmény: **'+(p.net>=0?'+':'-')+fmt(Math.abs(p.net))+' kredit**')],ephemeral:true});return true}
 if(action==='daily'){const p=player(i.guildId,i.user.id),now=Date.now(),day=86400000;if(now-p.lastDaily<day){const left=day-(now-p.lastDaily);await i.reply({content:'A napi bónuszt már felvetted. Várj még '+Math.floor(left/3600000)+' óra '+Math.ceil(left%3600000/60000)+' percet.',ephemeral:true});return true}p.lastDaily=now;p.balance+=DAILY;save();await i.reply({embeds:[emb('🎁 Napi bónusz','Jóváírtunk **'+fmt(DAILY)+' kreditet**. Egyenleged: **'+fmt(p.balance)+' kredit**.',0x3BA55D)],ephemeral:true});return true}
 if(action==='top'){const rows=Object.entries(g.players).sort((a,b)=>b[1].balance-a[1].balance).slice(0,10),desc=rows.length?rows.map((r,n)=>'**'+(n+1)+'.** <@'+r[0]+'> — '+fmt(r[1].balance)+' kredit').join('\n'):'Még nincs rangsorolt játékos.';await i.reply({embeds:[emb('🏆 Kaszinó toplista',desc)],ephemeral:true});return true}
 if(action==='table'){const id=Date.now()+'-'+i.user.id;g.tables[id]={host:i.user.id,players:[i.user.id],status:'open'};save();const row=new ActionRowBuilder().addComponents(new ButtonBuilder().setCustomId('casino:join:'+id).setLabel('Csatlakozás').setEmoji('🤝').setStyle(ButtonStyle.Success),new ButtonBuilder().setCustomId('casino:roll:'+id).setLabel('Kockapárbaj indítása').setEmoji('🎲').setStyle(ButtonStyle.Primary));await i.reply({embeds:[emb('👥 Többjátékos asztal','Házigazda: '+i.user+'\nJátékosok: 1/4\nCsatlakozzatok a közös kockapárbajhoz!')],components:[row]});return true}
 if(action.startsWith('join:')){const t=g.tables[action.slice(5)];if(!t||t.status!=='open'){await i.reply({content:'Ez az asztal már nem elérhető.',ephemeral:true});return true}if(!t.players.includes(i.user.id)&&t.players.length<4)t.players.push(i.user.id);save();await i.reply({content:'Csatlakoztál az asztalhoz. Játékosok: '+t.players.length+'/4.',ephemeral:true});return true}
 if(action.startsWith('roll:')){const t=g.tables[action.slice(5)];if(!t||t.host!==i.user.id||t.status!=='open'){await i.reply({content:'Csak a házigazda indíthatja a játékot.',ephemeral:true});return true}if(t.players.length<2){await i.reply({content:'Legalább két játékos szükséges.',ephemeral:true});return true}t.status='finished';const results=t.players.map(id=>({id,roll:1+Math.floor(Math.random()*6)})).sort((a,b)=>b.roll-a.roll);save();await i.update({embeds:[emb('🎲 Kockapárbaj eredménye',results.map((r,n)=>'**'+(n+1)+'.** <@'+r.id+'> — '+r.roll).join('\n')+'\n\nGyőztes: <@'+results[0].id+'>')],components:[]});return true}
 return false;
}
module.exports={casinoCommands,handleCasinoInteraction};
