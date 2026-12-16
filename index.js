require('dotenv').config();
const fs=require('node:fs');
const path=require('node:path');
const {
 Client,GatewayIntentBits,PermissionFlagsBits,REST,Routes,SlashCommandBuilder,
 EmbedBuilder,ChannelType
}=require('discord.js');

const TOKEN=process.env.DISCORD_TOKEN;
if(!TOKEN) throw new Error('Missing DISCORD_TOKEN');
const DATA_DIR=process.env.DATA_DIR||'/data';
fs.mkdirSync(DATA_DIR,{recursive:true});
const FILE=path.join(DATA_DIR,'moderation.json');
const read=()=>{try{return JSON.parse(fs.readFileSync(FILE,'utf8'))}catch{return {guilds:{}}}};
let store=read();
const save=()=>{const tmp=FILE+'.tmp';fs.writeFileSync(tmp,JSON.stringify(store,null,2));fs.renameSync(tmp,FILE)};
const cfg=g=>store.guilds[g]||(store.guilds[g]={settings:{},warnings:[],cases:[]});
const addCase=(g,data)=>{const c=cfg(g);const id=(c.cases.at(-1)?.id||0)+1;const row={id,at:Date.now(),...data};c.cases.push(row);save();return row};
const isMod=i=>i.memberPermissions?.has(PermissionFlagsBits.ModerateMembers)||i.memberPermissions?.has(PermissionFlagsBits.KickMembers)||i.memberPermissions?.has(PermissionFlagsBits.BanMembers)||i.memberPermissions?.has(PermissionFlagsBits.Administrator);
const isAdmin=i=>i.memberPermissions?.has(PermissionFlagsBits.Administrator)||i.memberPermissions?.has(PermissionFlagsBits.ManageGuild);
const reply=(i,content)=>i.reply({content,ephemeral:true});
const durationMs=s=>{const m=String(s).match(/^(\d+)(m|h|d)$/i);if(!m)return null;return Number(m[1])*({m:60000,h:3600000,d:86400000}[m[2].toLowerCase()])};
const fmt=ms=>{const n=Math.max(0,Math.floor(ms/1000));const d=Math.floor(n/86400),h=Math.floor(n%86400/3600),m=Math.floor(n%3600/60);return [d&&d+'n',h&&h+'ó',m&&m+'p'].filter(Boolean).join(' ')||'1 perc alatt'};
const commands=[
new SlashCommandBuilder().setName('warn').setDescription('Figyelmeztetés').addUserOption(o=>o.setName('tag').setDescription('Tag').setRequired(true)).addStringOption(o=>o.setName('indok').setDescription('Indok').setRequired(true).setMaxLength(500)),
new SlashCommandBuilder().setName('warnings').setDescription('Figyelmeztetések megtekintése').addUserOption(o=>o.setName('tag').setDescription('Tag').setRequired(true)),
new SlashCommandBuilder().setName('clearwarns').setDescription('Figyelmeztetések törlése').addUserOption(o=>o.setName('tag').setDescription('Tag').setRequired(true)).addStringOption(o=>o.setName('indok').setDescription('Indok')),
new SlashCommandBuilder().setName('timeout').setDescription('Tag időkorlátozása').addUserOption(o=>o.setName('tag').setDescription('Tag').setRequired(true)).addStringOption(o=>o.setName('ido').setDescription('Pl. 10m, 2h, 1d').setRequired(true)).addStringOption(o=>o.setName('indok').setDescription('Indok').setRequired(true)),
new SlashCommandBuilder().setName('untimeout').setDescription('Időkorlátozás feloldása').addUserOption(o=>o.setName('tag').setDescription('Tag').setRequired(true)).addStringOption(o=>o.setName('indok').setDescription('Indok')),
new SlashCommandBuilder().setName('kick').setDescription('Tag kirúgása').addUserOption(o=>o.setName('tag').setDescription('Tag').setRequired(true)).addStringOption(o=>o.setName('indok').setDescription('Indok').setRequired(true)),
new SlashCommandBuilder().setName('ban').setDescription('Tag kitiltása').addUserOption(o=>o.setName('tag').setDescription('Tag').setRequired(true)).addStringOption(o=>o.setName('indok').setDescription('Indok').setRequired(true)),
new SlashCommandBuilder().setName('tempban').setDescription('Ideiglenes kitiltás').addUserOption(o=>o.setName('tag').setDescription('Tag').setRequired(true)).addStringOption(o=>o.setName('ido').setDescription('Pl. 1d, 12h').setRequired(true)).addStringOption(o=>o.setName('indok').setDescription('Indok').setRequired(true)),
new SlashCommandBuilder().setName('unban').setDescription('Kitiltás feloldása').addStringOption(o=>o.setName('felhasznalo_id').setDescription('Discord felhasználói ID').setRequired(true)).addStringOption(o=>o.setName('indok').setDescription('Indok')),
new SlashCommandBuilder().setName('purge').setDescription('Üzenetek törlése').addIntegerOption(o=>o.setName('db').setDescription('1–100').setMinValue(1).setMaxValue(100).setRequired(true)),
new SlashCommandBuilder().setName('lock').setDescription('Csatorna lezárása').addStringOption(o=>o.setName('indok').setDescription('Indok')),
new SlashCommandBuilder().setName('unlock').setDescription('Csatorna feloldása').addStringOption(o=>o.setName('indok').setDescription('Indok')),
new SlashCommandBuilder().setName('slowmode').setDescription('Lassú mód beállítása').addIntegerOption(o=>o.setName('masodperc').setDescription('0–21600').setMinValue(0).setMaxValue(21600).setRequired(true)),
new SlashCommandBuilder().setName('userinfo').setDescription('Felhasználói információk').addUserOption(o=>o.setName('tag').setDescription('Tag').setRequired(true)),
new SlashCommandBuilder().setName('history').setDescription('Moderációs előzmények').addUserOption(o=>o.setName('tag').setDescription('Tag').setRequired(true)),
new SlashCommandBuilder().setName('modstats').setDescription('Moderátori statisztikák')
];
const client=new Client({intents:[GatewayIntentBits.Guilds,GatewayIntentBits.GuildMembers,GatewayIntentBits.GuildMessages,GatewayIntentBits.MessageContent]});
client.once('ready',async()=>{
 console.log('Moderator Bot online: '+client.user.tag);
 try{await new REST({version:'10'}).setToken(TOKEN).put(Routes.applicationCommands(client.user.id),{body:commands.map(x=>x.toJSON())});console.log('Global slash commands registered.')}catch(e){console.error('Command registration failed:',e)}
});
client.on('interactionCreate',async i=>{
 if(!i.isChatInputCommand()||!i.guildId)return;
 const g=i.guildId,u=i.user.id,c=cfg(g),name=i.commandName;
 try{
  if(name==='userinfo'){
   const user=i.options.getUser('tag',true),member=await i.guild.members.fetch(user.id).catch(()=>null);
   return i.reply({embeds:[new EmbedBuilder().setColor(0xD4AF37).setTitle('Felhasználói adatok').setThumbnail(user.displayAvatarURL()).addFields({name:'Felhasználó',value:user.tag},{name:'ID',value:user.id},{name:'Csatlakozott',value:member?.joinedAt?.toLocaleString('hu-HU')||'Nem elérhető'},{name:'Fiók létrehozva',value:user.createdAt.toLocaleString('hu-HU')})],ephemeral:true});
  }
  if(name==='warnings'){
   if(!isMod(i))return reply(i,'Nincs jogosultságod.');
   const t=i.options.getUser('tag',true),list=c.warnings.filter(w=>w.userId===t.id);
   return reply(i,list.length?list.map(w=>'#'+w.id+' • '+new Date(w.at).toLocaleString('hu-HU')+' • '+w.reason+' • <@'+w.modId+'>').join('\n'):'Nincs figyelmeztetés.');
  }
  if(name==='history'){
   if(!isMod(i))return reply(i,'Nincs jogosultságod.');
   const t=i.options.getUser('tag',true),list=c.cases.filter(x=>x.userId===t.id).slice(-15).reverse();
   return reply(i,list.length?list.map(x=>'#'+x.id+' • '+x.type+' • '+(x.reason||'Nincs indok')+' • '+new Date(x.at).toLocaleString('hu-HU')).join('\n'):'Nincs előzmény.');
  }
  if(name==='modstats'){
   if(!isMod(i))return reply(i,'Nincs jogosultságod.');
   const counts={};for(const x of c.cases)counts[x.modId]=(counts[x.modId]||0)+1;
   const body=Object.entries(counts).sort((a,b)=>b[1]-a[1]).slice(0,10).map(([id,n])=>'<@'+id+'> — '+n+' művelet').join('\n')||'Még nincs rögzített moderációs művelet.';
   return reply(i,body);
  }
  if(name==='warn'||name==='clearwarns'||name==='timeout'||name==='untimeout'||name==='kick'||name==='ban'||name==='tempban'||name==='unban'||name==='purge'||name==='lock'||name==='unlock'||name==='slowmode'){
   if(!isMod(i))return reply(i,'Nincs jogosultságod a moderációs művelethez.');
  }
  if(name==='warn'){
   const t=i.options.getUser('tag',true),reason=i.options.getString('indok',true);
   const row={id:(c.warnings.at(-1)?.id||0)+1,userId:t.id,modId:u,reason,at:Date.now()};c.warnings.push(row);const cs=addCase(g,{type:'WARN',userId:t.id,modId:u,reason});save();
   return reply(i,'Figyelmeztetés rögzítve: **'+t.tag+'** • #'+cs.id+' • '+reason);
  }
  if(name==='clearwarns'){
   if(!isAdmin(i))return reply(i,'Ehhez szerveradmin jogosultság kell.');
   const t=i.options.getUser('tag',true),before=c.warnings.length;c.warnings=c.warnings.filter(w=>w.userId!==t.id);addCase(g,{type:'CLEARWARNS',userId:t.id,modId:u,reason:i.options.getString('indok')||'Figyelmeztetések törlése'});save();
   return reply(i,before-c.warnings.length+' figyelmeztetés törölve.');
  }
  if(name==='timeout'){
   const t=i.options.getUser('tag',true),ms=durationMs(i.options.getString('ido',true)),reason=i.options.getString('indok',true);
   if(!ms||ms>28*86400000)return reply(i,'Hibás időtartam. Példa: 10m, 2h, 1d. Maximum 28 nap.');
   const m=await i.guild.members.fetch(t.id);await m.timeout(ms,reason);addCase(g,{type:'TIMEOUT '+fmt(ms),userId:t.id,modId:u,reason});return reply(i,t.tag+' időkorlátozva: **'+fmt(ms)+'**. Indok: '+reason);
  }
  if(name==='untimeout'){
   const t=i.options.getUser('tag',true),m=await i.guild.members.fetch(t.id);await m.timeout(null,i.options.getString('indok')||'Időkorlátozás feloldása');addCase(g,{type:'UNTIMEOUT',userId:t.id,modId:u,reason:i.options.getString('indok')||''});return reply(i,'Időkorlátozás feloldva: '+t.tag);
  }
  if(name==='kick'||name==='ban'||name==='tempban'){
   const t=i.options.getUser('tag',true),reason=i.options.getString('indok',true),m=await i.guild.members.fetch(t.id);
   if(name==='kick'){await m.kick(reason);addCase(g,{type:'KICK',userId:t.id,modId:u,reason});return reply(i,t.tag+' kirúgva. Indok: '+reason);}
   if(name==='ban'){await i.guild.members.ban(t.id,{reason});addCase(g,{type:'BAN',userId:t.id,modId:u,reason});return reply(i,t.tag+' kitiltva. Indok: '+reason);}
   const ms=durationMs(i.options.getString('ido',true));if(!ms)return reply(i,'Hibás időtartam. Példa: 1d vagy 12h.');
   await i.guild.members.ban(t.id,{reason});addCase(g,{type:'TEMPBAN '+fmt(ms),userId:t.id,modId:u,reason,unbanAt:Date.now()+ms});save();return reply(i,t.tag+' ideiglenesen kitiltva: '+fmt(ms)+'.');
  }
  if(name==='unban'){
   const id=i.options.getString('felhasznalo_id',true),reason=i.options.getString('indok')||'Kitiltás feloldása';await i.guild.members.unban(id,reason);addCase(g,{type:'UNBAN',userId:id,modId:u,reason});return reply(i,'Kitiltás feloldva: '+id);
  }
  if(name==='purge'){
   if(!i.memberPermissions.has(PermissionFlagsBits.ManageMessages))return reply(i,'Ehhez Üzenetek kezelése jogosultság kell.');
   const n=i.options.getInteger('db',true);const msgs=await i.channel.bulkDelete(n,true);addCase(g,{type:'PURGE',userId:'channel:'+i.channelId,modId:u,reason:msgs.size+' üzenet törölve'});return reply(i,msgs.size+' üzenet törölve.');
  }
  if(name==='lock'||name==='unlock'){
   if(!i.memberPermissions.has(PermissionFlagsBits.ManageChannels))return reply(i,'Ehhez Csatornák kezelése jogosultság kell.');
   const locked=name==='lock';await i.channel.permissionOverwrites.edit(i.guild.roles.everyone,{SendMessages:locked?false:null});addCase(g,{type:name.toUpperCase(),userId:'channel:'+i.channelId,modId:u,reason:i.options.getString('indok')||''});return reply(i,locked?'Csatorna lezárva.':'Csatorna feloldva.');
  }
  if(name==='slowmode'){
   if(!i.memberPermissions.has(PermissionFlagsBits.ManageChannels))return reply(i,'Ehhez Csatornák kezelése jogosultság kell.');
   const seconds=i.options.getInteger('masodperc',true);await i.channel.setRateLimitPerUser(seconds);addCase(g,{type:'SLOWMODE '+seconds+'s',userId:'channel:'+i.channelId,modId:u,reason:'Lassú mód módosítása'});return reply(i,'Lassú mód beállítva: '+seconds+' másodperc.');
  }
 }catch(e){console.error('Moderation error:',e);if(i.isRepliable()&&!i.replied)await reply(i,'A művelet nem sikerült. Ellenőrizd a bot jogosultságait és a rangsorrendet.').catch(()=>{});}
});
setInterval(async()=>{
 for(const [gid,c] of Object.entries(store.guilds||{})){
  for(const x of c.cases.filter(x=>x.type.startsWith('TEMPBAN')&&x.unbanAt&&x.unbanAt<=Date.now()&&!x.unbanned)){
   try{const guild=await client.guilds.fetch(gid);await guild.members.unban(x.userId,'Ideiglenes kitiltás lejárt');x.unbanned=true;save()}catch(e){console.error('Tempban expiry:',e.message)}
  }
 }
},30000);
client.login(TOKEN);
