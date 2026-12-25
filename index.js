require('dotenv').config();
const fs=require('node:fs');
const path=require('node:path');
const {
 Client,GatewayIntentBits,PermissionFlagsBits,REST,Routes,SlashCommandBuilder,
 EmbedBuilder,ChannelType
}=require('discord.js');

const TOKEN=process.env.DISCORD_TOKEN||process.env.BOT_TOKEN;
if(!TOKEN) throw new Error('Missing DISCORD_TOKEN');
const DATA_DIR=process.env.DATA_DIR||'/data';
fs.mkdirSync(DATA_DIR,{recursive:true});
const FILE=path.join(DATA_DIR,'moderation.json');
const read=()=>{try{return JSON.parse(fs.readFileSync(FILE,'utf8'))}catch{return {guilds:{}}}};
let store=read();
const save=()=>{const tmp=FILE+'.tmp';fs.writeFileSync(tmp,JSON.stringify(store,null,2));fs.renameSync(tmp,FILE)};
const cfg=g=>store.guilds[g]||(store.guilds[g]={settings:{automod:{enabled:false,blockInvites:false,spamLimit:5,spamWindow:7000,badWords:[],logChannelId:''},notes:{}},warnings:[],cases:[]});
const addCase=(g,data)=>{const c=cfg(g);const id=(c.cases.at(-1)?.id||0)+1;const row={id,at:Date.now(),...data};c.cases.push(row);save();return row};
const isMod=i=>i.memberPermissions?.has(PermissionFlagsBits.ModerateMembers)||i.memberPermissions?.has(PermissionFlagsBits.KickMembers)||i.memberPermissions?.has(PermissionFlagsBits.BanMembers)||i.memberPermissions?.has(PermissionFlagsBits.Administrator);
const isAdmin=i=>i.memberPermissions?.has(PermissionFlagsBits.Administrator)||i.memberPermissions?.has(PermissionFlagsBits.ManageGuild);
const reply=(i,content)=>i.reply({content,ephemeral:true});
const durationMs=s=>{const m=String(s).match(/^(\d+)(m|h|d)$/i);if(!m)return null;return Number(m[1])*({m:60000,h:3600000,d:86400000}[m[2].toLowerCase()])};
const fmt=ms=>{const n=Math.max(0,Math.floor(ms/1000));const d=Math.floor(n/86400),h=Math.floor(n%86400/3600),m=Math.floor(n%3600/60);return [d&&d+'n',h&&h+'ó',m&&m+'p'].filter(Boolean).join(' ')||'1 perc alatt'};
const commands=[
new SlashCommandBuilder().setName('parancsok').setDescription('A Moderátor Bot parancsainak és használatának súgója'),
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
new SlashCommandBuilder().setName('modstats').setDescription('Moderátori statisztikák'),
new SlashCommandBuilder().setName('nickname').setDescription('Tag becenevének módosítása').addUserOption(o=>o.setName('tag').setDescription('Tag').setRequired(true)).addStringOption(o=>o.setName('nev').setDescription('Új becenév').setRequired(true).setMaxLength(32)),
new SlashCommandBuilder().setName('note').setDescription('Moderátori megjegyzés hozzáadása').addUserOption(o=>o.setName('tag').setDescription('Tag').setRequired(true)).addStringOption(o=>o.setName('megjegyzes').setDescription('Megjegyzés').setRequired(true).setMaxLength(500)),
new SlashCommandBuilder().setName('notes').setDescription('Moderátori megjegyzések').addUserOption(o=>o.setName('tag').setDescription('Tag').setRequired(true)),
new SlashCommandBuilder().setName('embed').setDescription('Embed üzenet küldése').addStringOption(o=>o.setName('cim').setDescription('Embed címe').setRequired(true).setMaxLength(256)).addStringOption(o=>o.setName('leiras').setDescription('Embed szövege').setRequired(true).setMaxLength(4000)).addStringOption(o=>o.setName('szin').setDescription('Hex szín, pl. #D4AF37').setRequired(false).setMaxLength(7)).addChannelOption(o=>o.setName('csatorna').setDescription('Célcsatorna').addChannelTypes(ChannelType.GuildText).setRequired(true)),
new SlashCommandBuilder().setName('automod').setDescription('Automatikus moderáció beállítása')
 .addSubcommand(s=>s.setName('status').setDescription('Automod állapotának megtekintése'))
 .addSubcommand(s=>s.setName('bekapcsol').setDescription('Automod bekapcsolása'))
 .addSubcommand(s=>s.setName('kikapcsol').setDescription('Automod kikapcsolása'))
 .addSubcommand(s=>s.setName('meghivok').setDescription('Discord meghívók szűrése').addBooleanOption(o=>o.setName('engedelyezve').setDescription('Be vagy ki').setRequired(true)))
 .addSubcommand(s=>s.setName('spam').setDescription('Spamküszöb beállítása').addIntegerOption(o=>o.setName('darab').setDescription('Üzenetek száma (3–10)').setMinValue(3).setMaxValue(10).setRequired(true)))
 .addSubcommand(s=>s.setName('tiltott_szo').setDescription('Tiltott szó hozzáadása').addStringOption(o=>o.setName('szo').setDescription('Szó vagy kifejezés').setRequired(true).setMaxLength(50)))
 .addSubcommand(s=>s.setName('szo_torles').setDescription('Tiltott szó eltávolítása').addStringOption(o=>o.setName('szo').setDescription('Törlendő szó').setRequired(true).setMaxLength(50)))
 .addSubcommand(s=>s.setName('naplo').setDescription('Moderációs naplócsatorna beállítása').addChannelOption(o=>o.setName('csatorna').setDescription('Naplócsatorna').addChannelTypes(ChannelType.GuildText).setRequired(true)))
];
const client=new Client({intents:[GatewayIntentBits.Guilds,GatewayIntentBits.GuildMembers,GatewayIntentBits.GuildMessages,GatewayIntentBits.MessageContent]});
client.once('ready',async()=>{
 console.log('Moderator Bot online: '+client.user.tag);
 try{await new REST({version:'10'}).setToken(TOKEN).put(Routes.applicationCommands(client.user.id),{body:commands.map(x=>x.toJSON())});console.log('Global slash commands registered.')}catch(e){console.error('Command registration failed:',e)}
});

// Védi a !tagok parancsot az ugyanazon üzenet ismételt feldolgozásától.
const processedTagokMessages=new Set();
client.on('messageCreate',async m=>{
 if(!m.guild||m.author.bot)return;

 // !tagok @rang — nyilvánosan megpingeli a rangot, majd kilistázza a rang tagjait.
 const tagokMatch=m.content.trim().match(/^!tagok(?:\s+<@&([0-9]{17,20})>|\s+([0-9]{17,20}))?$/i);
 if(tagokMatch){
  if(processedTagokMessages.has(m.id))return;
  processedTagokMessages.add(m.id);
  if(processedTagokMessages.size>2000)processedTagokMessages.clear();
  if(!tagokMatch[1]&&!tagokMatch[2])return m.reply('Használat: \`!tagok @rang\` — add meg a kilistázandó rangot.');
  const canUse=m.memberPermissions?.has(PermissionFlagsBits.ModerateMembers)||
   m.memberPermissions?.has(PermissionFlagsBits.ManageRoles)||
   m.memberPermissions?.has(PermissionFlagsBits.Administrator);
  if(!canUse)return m.reply('❌ Ehhez moderátori vagy rangkezelési jogosultság szükséges.');
  const roleId=tagokMatch[1]||tagokMatch[2];
  const role=await m.guild.roles.fetch(roleId).catch(()=>null);
  if(!role)return m.reply('❌ Nem találom ezt a rangot ezen a szerveren.');
  try{
   await m.guild.members.fetch();
   // Egy Discord-felhasználó csak egyszer kerülhet a listába (Discord ID alapján).
   const uniqueMembers=new Map();
   for(const member of role.members.values()){
    if(!member.user.bot&&!uniqueMembers.has(member.id))uniqueMembers.set(member.id,member);
   }
   const members=[...uniqueMembers.values()]
    .sort((a,b)=>a.displayName.localeCompare(b.displayName,'hu')||a.id.localeCompare(b.id));
   const header='📢 **Rangtagok – '+role.name+'**\n🔔 <@&'+role.id+'>\n👥 **Tagok száma: '+members.length+'**';
   const lines=members.length?members.map((member,index)=>(index+1)+'. '+member.displayName):['Jelenleg nincs tag ezen a rangon.'];
   const chunks=[];let current=header;
   for(const line of lines){
    if((current+'\n'+line).length>1900){chunks.push(current);current=line;}
    else current+='\n'+line;
   }
   chunks.push(current);
   for(let index=0;index<chunks.length;index++){
    await m.channel.send({content:chunks[index],allowedMentions:{roles:index===0?[role.id]:[],parse:[]}});
   }
  }catch(error){
   console.error('!tagok hiba:',error);
   await m.reply('❌ Nem sikerült lekérni a rang tagjait. Ellenőrizd a bot rangsorát és a Server Members Intent beállítást.').catch(()=>{});
  }
  return;
 }

 const a=cfg(m.guild.id).settings.automod;if(!a?.enabled)return;
 const content=m.content||'',now=Date.now();
 const hitInvite=a.blockInvites&&/(discord\\.gg\\/|discord(app)?\\.com\\/invite\\/)/i.test(content);
 const hitWord=(a.badWords||[]).some(w=>w&&content.toLowerCase().includes(w));
 const key=m.guild.id+':'+m.author.id,arr=recentMessages.get(key)||[];
 const recent=arr.filter(t=>now-t<a.spamWindow);recent.push(now);recentMessages.set(key,recent);
 const hitSpam=recent.length>=Number(a.spamLimit||5);
 if(hitInvite||hitWord||hitSpam){
  try{await m.delete();}catch(e){console.error('Automod delete:',e.message)}
  if(hitSpam){recentMessages.set(key,[]);const member=await m.guild.members.fetch(m.author.id).catch(()=>null);if(member)await member.timeout(5*60*1000,'Automatikus spamvédelem').catch(()=>{});}
  addCase(m.guild.id,{type:'AUTOMOD',userId:m.author.id,modId:client.user.id,reason:hitInvite?'Meghívólink':hitWord?'Tiltott szó':'Spamvédelem'});
  const ch=a.logChannelId?await m.guild.channels.fetch(a.logChannelId).catch(()=>null):null;
  if(ch?.isTextBased())ch.send({embeds:[new EmbedBuilder().setColor(0xD4AF37).setTitle('Automatikus moderáció').setDescription('Üzenet eltávolítva: <@'+m.author.id+'>').addFields({name:'Ok',value:hitInvite?'Meghívólink':hitWord?'Tiltott szó':'Spamvédelem'},{name:'Csatorna',value:'<#'+m.channelId+'>'})]}).catch(()=>{});
 }
});
const recentMessages=new Map();
async function sendLog(guild,embed){const a=cfg(guild.id).settings.automod, ch=a?.logChannelId?await guild.channels.fetch(a.logChannelId).catch(()=>null):null;if(ch?.isTextBased())await ch.send({embeds:[embed]}).catch(()=>{});}
client.on('messageDelete',m=>{if(m.guild&&!m.author?.bot)sendLog(m.guild,new EmbedBuilder().setColor(0xD4AF37).setTitle('Üzenet törölve').setDescription('Csatorna: <#'+m.channelId+'>\\nSzerző: '+(m.author?.tag||'Ismeretlen')).addFields({name:'Üzenet',value:(m.content||'Nem elérhető').slice(0,1000)}));});
client.on('messageUpdate',(oldM,newM)=>{if(newM.guild&&!newM.author?.bot&&oldM.content!==newM.content)sendLog(newM.guild,new EmbedBuilder().setColor(0xD4AF37).setTitle('Üzenet szerkesztve').setDescription('Csatorna: <#'+newM.channelId+'>\\nSzerző: '+(newM.author?.tag||'Ismeretlen')).addFields({name:'Előtte',value:(oldM.content||'Nem elérhető').slice(0,900)},{name:'Utána',value:(newM.content||'Nem elérhető').slice(0,900)}));});
client.on('guildMemberAdd',m=>sendLog(m.guild,new EmbedBuilder().setColor(0x3BA55D).setTitle('Új tag').setDescription(m.user.tag+' csatlakozott.')));
client.on('guildMemberRemove',m=>sendLog(m.guild,new EmbedBuilder().setColor(0xED4245).setTitle('Tag kilépett').setDescription(m.user.tag+' elhagyta a szervert.')));

client.on('interactionCreate',async i=>{
 if(!i.isChatInputCommand()||!i.guildId)return;
 const g=i.guildId,u=i.user.id,c=cfg(g),name=i.commandName;
 try{
  if(name==='parancsok'){
   const help=new EmbedBuilder().setColor(0xD4AF37)
    .setTitle('📖 ROB RUN HUNGARY | Moderátor Bot – Parancsok')
    .setDescription('A moderációs, naplózási és automatikus védelmi funkciók használati útmutatója.')
    .addFields(
     {name:'⚠️ Figyelmeztetések és előzmények',value:'`/warn tag indok` – Figyelmeztetést rögzít.\n`/warnings tag` – Megmutatja a tag figyelmeztetéseit.\n`/clearwarns tag` – Törli a tag figyelmeztetéseit (admin).\n`/history tag` – Megmutatja a moderációs előzményeket.'},
     {name:'🔨 Szankciók',value:'`/timeout tag ido indok` – Időkorlátozás (pl. 10m, 2h, 1d; max. 28 nap).\n`/untimeout tag` – Feloldja az időkorlátozást.\n`/kick tag indok` – Kirúgja a tagot.\n`/ban tag indok` – Kitiltja a tagot.\n`/tempban tag ido indok` – Ideiglenesen kitilt; lejáratkor automatikusan feloldja.\n`/unban felhasznalo_id` – Feloldja a kitiltást.'},
     {name:'🧹 Csatorna és felhasználó',value:'`/purge db` – Töröl 1–100 üzenetet.\n`/lock` / `/unlock` – Lezárja vagy feloldja az aktuális csatornát.\n`/slowmode masodperc` – Beállítja a lassú módot.\n`/userinfo tag` – Felhasználói adatokat mutat.\n`/nickname tag nev` – Becenevet módosít.'},
     {name:'📝 Moderátori eszközök',value:'`/note tag megjegyzes` – Belső moderátori megjegyzést ment.\n`/notes tag` – Megmutatja a megjegyzéseket.\n`/modstats` – Moderátori statisztikákat jelenít meg.\n`/embed cim leiras csatorna` – Embed üzenetet küld a kiválasztott csatornába.'},
     {name:'🛡️ Automod és ranglista',value:'`/automod status` – Automod állapot.\n`/automod bekapcsol` / `kikapcsol` – Védelem be- és kikapcsolása.\n`/automod meghivok engedelyezve` – Meghívólink-szűrés.\n`/automod spam darab` – Spamküszöb.\n`/automod tiltott_szo szo` / `szo_torles szo` – Tiltott szavak kezelése.\n`/automod naplo csatorna` – Naplócsatorna beállítása.\n`!tagok @rang` – Kilistázza a rang tagjait (moderátori vagy rangkezelési jogosultság kell).'},
     {name:'🔐 Jogosultságok',value:'A szankciós és moderációs parancsokhoz megfelelő moderátori jogosultság szükséges. A beállításokat, figyelmeztetések törlését és az automodot szerveradmin kezelheti; egyes csatornaműveletekhez külön csatornakezelési vagy üzenetkezelési jog kell.'}
    ).setFooter({text:'Rob Run Hungary • Moderátor Bot'});
   return i.reply({embeds:[help],ephemeral:true});
  }
  if(name==='embed'){
   if(!isAdmin(i))return reply(i,'Az embed küldéséhez szerveradmin jogosultság kell.');
   const title=i.options.getString('cim',true),description=i.options.getString('leiras',true),rawColor=i.options.getString('szin')||'#D4AF37',channel=i.options.getChannel('csatorna',true);
   const color=rawColor.match(/^#?[0-9a-fA-F]{6}$/)?parseInt(rawColor.replace('#',''),16):0xD4AF37;
   const embed=new EmbedBuilder().setColor(color).setTitle(title).setDescription(description).setTimestamp();
   await channel.send({embeds:[embed]});
   return reply(i,'Embed sikeresen elküldve ide: <#'+channel.id+'>');
  }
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
  if(name==='automod'){
   if(!isAdmin(i))return reply(i,'Az automod beállításához szerveradmin jogosultság kell.');
   const sub=i.options.getSubcommand(),a=c.settings.automod||(c.settings.automod={enabled:false,blockInvites:false,spamLimit:5,spamWindow:7000,badWords:[],logChannelId:''});
   if(sub==='status')return reply(i,'Automod: **'+(a.enabled?'bekapcsolva':'kikapcsolva')+'**\\nMeghívószűrés: '+(a.blockInvites?'be':'ki')+'\\nSpamküszöb: '+a.spamLimit+' üzenet / 7 mp\\nTiltott szavak: '+(a.badWords.length?a.badWords.join(', '):'nincs')+'\\nNapló: '+(a.logChannelId?'<#'+a.logChannelId+'>':'nincs beállítva'));
   if(sub==='bekapcsol')a.enabled=true;
   if(sub==='kikapcsol')a.enabled=false;
   if(sub==='meghivok')a.blockInvites=i.options.getBoolean('engedelyezve',true);
   if(sub==='spam')a.spamLimit=i.options.getInteger('darab',true);
   if(sub==='tiltott_szo'){const w=i.options.getString('szo',true).toLowerCase();if(!a.badWords.includes(w))a.badWords.push(w);}
   if(sub==='szo_torles'){const w=i.options.getString('szo',true).toLowerCase();a.badWords=a.badWords.filter(x=>x!==w);}
   if(sub==='naplo')a.logChannelId=i.options.getChannel('csatorna',true).id;
   save();return reply(i,'Automod beállítás mentve.');
  }
  if(name==='note'){
   if(!isMod(i))return reply(i,'Nincs jogosultságod.');
   const t=i.options.getUser('tag',true),note=i.options.getString('megjegyzes',true);
   c.settings.notes||(c.settings.notes={});c.settings.notes[t.id]||(c.settings.notes[t.id]=[]);
   c.settings.notes[t.id].push({text:note,modId:u,at:Date.now()});addCase(g,{type:'NOTE',userId:t.id,modId:u,reason:note});
   return reply(i,'Megjegyzés elmentve '+t.tag+' profiljához.');
  }
  if(name==='notes'){
   if(!isMod(i))return reply(i,'Nincs jogosultságod.');
   const t=i.options.getUser('tag',true),list=c.settings.notes?.[t.id]||[];
   return reply(i,list.length?list.slice(-10).map(x=>new Date(x.at).toLocaleString('hu-HU')+' • '+x.text+' • <@'+x.modId+'>').join('\\n'):'Ehhez a taghoz nincs megjegyzés.');
  }
  if(name==='nickname'){
   if(!i.memberPermissions.has(PermissionFlagsBits.ManageNicknames))return reply(i,'Ehhez Becenevek kezelése jogosultság kell.');
   const t=i.options.getUser('tag',true),m=await i.guild.members.fetch(t.id),nick=i.options.getString('nev',true);
   await m.setNickname(nick,'Moderátori művelet');addCase(g,{type:'NICKNAME',userId:t.id,modId:u,reason:'Új becenév: '+nick});return reply(i,'Becenév módosítva: '+t.tag);
  }
  if(name==='modstats'){
   if(!isMod(i))return reply(i,'Nincs jogosultságod.');
   const counts={};for(const x of c.cases)counts[x.modId]=(counts[x.modId]||0)+1;
   const body=Object.entries(counts).sort((a,b)=>b[1]-a[1]).slice(0,10).map(([id,n])=>'<@'+id+'> — '+n+' művelet').join('\n')||'Még nincs rögzített moderációs művelet.';
   return reply(i,body);
  }
  if(name==='warn'||name==='clearwarns'||name==='timeout'||name==='untimeout'||name==='kick'||name==='ban'||name==='tempban'||name==='unban'||name==='purge'||name==='lock'||name==='unlock'||name==='slowmode'||name==='nickname'){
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
