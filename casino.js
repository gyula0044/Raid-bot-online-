const fs=require('node:fs'),path=require('node:path');
const {SlashCommandBuilder,EmbedBuilder,ActionRowBuilder,ButtonBuilder,ButtonStyle,PermissionFlagsBits,ModalBuilder,TextInputBuilder,TextInputStyle}=require('discord.js');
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
  new ButtonBuilder().setCustomId('casino:roulette-table').setLabel('Közös rulett').setEmoji('👥').setStyle(ButtonStyle.Success)),
 new ActionRowBuilder().addComponents(
  new ButtonBuilder().setCustomId('casino:duel-create').setLabel('1v1 párbaj').setEmoji('⚔️').setStyle(ButtonStyle.Primary),
  new ButtonBuilder().setCustomId('casino:tournament-create').setLabel('Bajnokság létrehozása').setEmoji('🏆').setStyle(ButtonStyle.Success)),
 new ActionRowBuilder().addComponents(
  new ButtonBuilder().setCustomId('casino:tournament-join').setLabel('Nevezés').setStyle(ButtonStyle.Success),
  new ButtonBuilder().setCustomId('casino:tournament-status').setLabel('Bajnokság állapota').setStyle(ButtonStyle.Secondary),
  new ButtonBuilder().setCustomId('casino:tournament-start').setLabel('Bajnokság indítása').setStyle(ButtonStyle.Primary))
];
const casinoCommands=[
 new SlashCommandBuilder().setName('kaszino-panel').setDescription('Nyilvános kaszinópanel'),
 new SlashCommandBuilder().setName('kaszino-egyenleg').setDescription('Saját kredit-egyenleg'),
 new SlashCommandBuilder().setName('kaszino-parbaj').setDescription('Hívj ki valakit egy 1v1 kaszinópárbajra')
  .addUserOption(o=>o.setName('ellenfel').setDescription('Kit hívsz ki?').setRequired(true))
  .addIntegerOption(o=>o.setName('tet').setDescription('Mindkét játékos ennyit tesz fel').setRequired(true).setMinValue(100).setMaxValue(10000))
  .addStringOption(o=>o.setName('jatek').setDescription('Párbaj típusa').setRequired(true)
   .addChoices({name:'Kockapárbaj',value:'dice'},{name:'Pénzfeldobás',value:'coin'})),
 new SlashCommandBuilder().setName('kaszino-bajnoksag').setDescription('Kaszinó bajnokság kezelése')
  .addSubcommand(x=>x.setName('letrehozas').setDescription('Új kieséses bajnokság indítása')
   .addIntegerOption(o=>o.setName('nevezesi_dij').setDescription('Nevezési díj játékosonként').setRequired(true).setMinValue(100).setMaxValue(5000)))
  .addSubcommand(x=>x.setName('csatlakozas').setDescription('Csatlakozás a nyitott bajnoksághoz'))
  .addSubcommand(x=>x.setName('inditas').setDescription('Bajnokság indítása (csak a szervező)'))
  .addSubcommand(x=>x.setName('statusz').setDescription('Aktuális bajnokság állapota')),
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
 if(i.isChatInputCommand()&&i.commandName==='kaszino-bajnoksag'){
  const g=gd(i.guildId),sub=i.options.getSubcommand();
  const active=Object.entries(g.tables).find(([id,t])=>id.startsWith('tournament-')&&['open','running'].includes(t.status));
  if(sub==='letrehozas'){
   if(active){await i.reply({content:'Már van aktív bajnokság ezen a szerveren.',ephemeral:true});return true}
   const fee=i.options.getInteger('nevezesi_dij',true),p=player(i.guildId,i.user.id);
   if(p.balance<fee){await i.reply({content:'Nincs elég kredited a nevezési díjhoz.',ephemeral:true});return true}
   const id=Date.now()+'-'+i.user.id;
   g.tables['tournament-'+id]={type:'tournament',host:i.user.id,fee,players:[i.user.id],status:'open',createdAt:Date.now()};
   p.balance-=fee;p.games++;p.net-=fee;save();
   await i.reply({embeds:[emb('🏆 Kieséses kaszinóbajnokság','Szervező: '+i.user+'\\nNevezési díj: **'+fmt(fee)+' kredit/fő**\\nJátékosok: **1/8**\\n\\nA nevezés a kaszino-bajnoksag csatlakozas paranccsal lehetséges. Legalább 2, legfeljebb 8 játékos indulhat. A nevezési díj levonásra került.')]});return true
  }
  if(sub==='csatlakozas'){
   if(!active||active[1].status!=='open'){await i.reply({content:'Jelenleg nincs nyitott bajnokság.',ephemeral:true});return true}
   const t=active[1],p=player(i.guildId,i.user.id);
   if(t.players.includes(i.user.id)){await i.reply({content:'Már beneveztél erre a bajnokságra.',ephemeral:true});return true}
   if(t.players.length>=8){await i.reply({content:'A bajnokság megtelt (8/8).',ephemeral:true});return true}
   if(p.balance<t.fee){await i.reply({content:'Nincs elég kredited a nevezési díjhoz.',ephemeral:true});return true}
   p.balance-=t.fee;p.games++;p.net-=t.fee;t.players.push(i.user.id);save();
   await i.reply({content:'Sikeresen beneveztél! Játékosok: **'+t.players.length+'/8**. Nevezési díj: **'+fmt(t.fee)+' kredit**.',ephemeral:true});return true
  }
  if(sub==='statusz'){
   if(!active){await i.reply({content:'Nincs aktív bajnokság.',ephemeral:true});return true}
   const t=active[1];await i.reply({embeds:[emb('🏆 Bajnokság állapota','Szervező: <@'+t.host+'>\\nNevezők: '+t.players.map(x=>'<@'+x+'>').join(', ')+'\\nNevezési díj: **'+fmt(t.fee)+' kredit/fő**\\nÁllapot: **'+(t.status==='open'?'Nevezés nyitva':'Folyamatban')+'**')],ephemeral:true});return true
  }
  if(sub==='inditas'){
   if(!active||active[1].status!=='open'){await i.reply({content:'Nincs indítható bajnokság.',ephemeral:true});return true}
   const t=active[1];if(t.host!==i.user.id){await i.reply({content:'Csak a szervező indíthatja a bajnokságot.',ephemeral:true});return true}
   if(t.players.length<2){await i.reply({content:'Legalább két játékos szükséges.',ephemeral:true});return true}
   t.status='running';let round=t.players.slice(),roundNo=1,report=[];
   while(round.length>1){
    const next=[];
    for(let n=0;n<round.length;n+=2){
     if(n+1>=round.length){next.push(round[n]);report.push('**'+roundNo+'. kör:** <@'+round[n]+'> erőnyerőként továbbjutott.');continue}
     const a=1+Math.floor(Math.random()*6),b=1+Math.floor(Math.random()*6),winner=a===b?(Math.random()<.5?round[n]:round[n+1]):(a>b?round[n]:round[n+1]);
     next.push(winner);report.push('**'+roundNo+'. kör:** <@'+round[n]+'> ('+a+') vs <@'+round[n+1]+'> ('+b+') → <@'+winner+'> továbbjut.');
    }
    round=next;roundNo++;
   }
   const champ=round[0],pot=t.players.length*t.fee,cp=player(i.guildId,champ);cp.balance+=pot;cp.net+=pot;cp.wins++;cp.tournamentWins=(cp.tournamentWins||0)+1;t.status='finished';t.winner=champ;t.pot=pot;save();
   await i.reply({embeds:[emb('🏆 Bajnokság végeredménye',report.join('\\n')+'\\n\\n👑 Bajnok: <@'+champ+'>\\nNyeremény: **'+fmt(pot)+' kredit** ('+t.players.length+' nevező × '+fmt(t.fee)+' kredit).')]});return true
  }
 }
 if(i.isChatInputCommand()&&i.commandName==='kaszino-parbaj'){
  const opponent=i.options.getUser('ellenfel',true),stake=i.options.getInteger('tet',true),kind=i.options.getString('jatek',true);
  if(opponent.bot||opponent.id===i.user.id){await i.reply({content:'Botot vagy saját magadat nem hívhatod ki.',ephemeral:true});return true}
  const a=player(i.guildId,i.user.id),b=player(i.guildId,opponent.id);
  if(a.balance<stake){await i.reply({content:'Nincs elég kredited ehhez a téthez.',ephemeral:true});return true}
  const id=Date.now()+'-'+i.user.id+'-'+opponent.id;
  g.tables['duel-'+id]={type:'duel',host:i.user.id,opponent:opponent.id,stake,kind,status:'pending',createdAt:Date.now()};
  save();
  const row=new ActionRowBuilder().addComponents(
   new ButtonBuilder().setCustomId('casino:duel-accept:'+id).setLabel('Elfogadás').setEmoji('⚔️').setStyle(ButtonStyle.Success),
   new ButtonBuilder().setCustomId('casino:duel-decline:'+id).setLabel('Elutasítás').setStyle(ButtonStyle.Danger));
  await i.reply({content:opponent.toString()+' kihívást kaptál '+i.user.toString()+' játékostól!\\nTét: **'+fmt(stake)+' kredit/fő** • Játék: **'+(kind==='dice'?'Kockapárbaj':'Pénzfeldobás')+'**\\nA nyertes mindkét tétet megkapja.',components:[row]});return true
 }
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
 if((!i.isButton()&&!i.isModalSubmit())||!i.customId.startsWith('casino:'))return false;
 const action=i.customId.slice(7),g=gd(i.guildId);
 if(i.isButton()&&action==='duel-create'){
  const m=new ModalBuilder().setCustomId('casino:duel-modal').setTitle('1v1 párbaj indítása');
  m.addComponents(new ActionRowBuilder().addComponents(new TextInputBuilder().setCustomId('opponent').setLabel('Ellenfél Discord ID-ja').setStyle(TextInputStyle.Short).setRequired(true).setMinLength(17).setMaxLength(20)),new ActionRowBuilder().addComponents(new TextInputBuilder().setCustomId('stake').setLabel('Tét játékosonként (100–10 000)').setStyle(TextInputStyle.Short).setRequired(true).setMaxLength(5)),new ActionRowBuilder().addComponents(new TextInputBuilder().setCustomId('kind').setLabel('Játék: dice vagy coin').setStyle(TextInputStyle.Short).setRequired(true).setMaxLength(4).setValue('dice')));
  await i.showModal(m);return true
 }
 if(i.isButton()&&action==='tournament-create'){
  const m=new ModalBuilder().setCustomId('casino:tournament-create-modal').setTitle('Bajnokság létrehozása');
  m.addComponents(new ActionRowBuilder().addComponents(new TextInputBuilder().setCustomId('fee').setLabel('Nevezési díj (100–5000 kredit)').setStyle(TextInputStyle.Short).setRequired(true).setMaxLength(4)));
  await i.showModal(m);return true
 }
 if(i.isModalSubmit()&&action==='duel-modal'){
  const opponentId=i.fields.getTextInputValue('opponent').trim(),stake=Number(i.fields.getTextInputValue('stake')),kind=i.fields.getTextInputValue('kind').trim().toLowerCase();
  if(!/^[0-9]{17,20}$/.test(opponentId)||!Number.isInteger(stake)||stake<100||stake>10000||!['dice','coin'].includes(kind)){await i.reply({content:'Hibás ellenfél-azonosító, tét vagy játéktípus. A játék dice vagy coin lehet.',ephemeral:true});return true}
  if(opponentId===i.user.id){await i.reply({content:'Saját magadat nem hívhatod ki.',ephemeral:true});return true}
  const a=player(i.guildId,i.user.id);if(a.balance<stake){await i.reply({content:'Nincs elég kredited ehhez a téthez.',ephemeral:true});return true}
  const id=Date.now()+'-'+i.user.id+'-'+opponentId;g.tables['duel-'+id]={type:'duel',host:i.user.id,opponent:opponentId,stake,kind,status:'pending',createdAt:Date.now()};save();
  const row=new ActionRowBuilder().addComponents(new ButtonBuilder().setCustomId('casino:duel-accept:'+id).setLabel('Elfogadás').setStyle(ButtonStyle.Success),new ButtonBuilder().setCustomId('casino:duel-decline:'+id).setLabel('Elutasítás').setStyle(ButtonStyle.Danger));
  await i.reply({content:'<@'+opponentId+'> kihívást kapott tőled! Tét: **'+fmt(stake)+' kredit/fő** • '+(kind==='dice'?'Kockapárbaj':'Pénzfeldobás')+'.',components:[row]});return true
 }
 if(i.isModalSubmit()&&action==='tournament-create-modal'){
  const fee=Number(i.fields.getTextInputValue('fee')),active=Object.entries(g.tables).find(([id,t])=>id.startsWith('tournament-')&&['open','running'].includes(t.status));
  if(active){await i.reply({content:'Már van aktív bajnokság.',ephemeral:true});return true}
  const p=player(i.guildId,i.user.id);if(!Number.isInteger(fee)||fee<100||fee>5000){await i.reply({content:'A nevezési díj 100 és 5000 kredit között lehet.',ephemeral:true});return true}
  if(p.balance<fee){await i.reply({content:'Nincs elég kredited a nevezéshez.',ephemeral:true});return true}
  const id=Date.now()+'-'+i.user.id;g.tables['tournament-'+id]={type:'tournament',host:i.user.id,fee,players:[i.user.id],status:'open',createdAt:Date.now()};p.balance-=fee;p.net-=fee;save();
  await i.reply({embeds:[emb('🏆 Bajnokság létrehozva','Szervező: '+i.user+'\\nNevezési díj: **'+fmt(fee)+' kredit/fő**\\nJátékosok: **1/8**\\nA többiek a panel **Nevezés** gombjával csatlakozhatnak.') ]});return true
 }
 if(i.isButton()&&['tournament-join','tournament-status','tournament-start'].includes(action)){
  const active=Object.entries(g.tables).find(([id,t])=>id.startsWith('tournament-')&&['open','running'].includes(t.status));
  if(!active){await i.reply({content:'Nincs aktív bajnokság.',ephemeral:true});return true}
  const t=active[1];
  if(action==='tournament-join'){
   const p=player(i.guildId,i.user.id);if(t.status!=='open'){await i.reply({content:'A nevezés lezárult.',ephemeral:true});return true}
   if(t.players.includes(i.user.id)){await i.reply({content:'Már beneveztél.',ephemeral:true});return true}
   if(t.players.length>=8){await i.reply({content:'A bajnokság megtelt.',ephemeral:true});return true}
   if(p.balance<t.fee){await i.reply({content:'Nincs elég kredited.',ephemeral:true});return true}
   p.balance-=t.fee;p.net-=t.fee;t.players.push(i.user.id);save();await i.reply({content:'Sikeres nevezés! **'+t.players.length+'/8** játékos.',ephemeral:true});return true
  }
  if(action==='tournament-status'){
   await i.reply({embeds:[emb('🏆 Bajnokság állapota','Szervező: <@'+t.host+'>\\nNevezők: '+t.players.map(x=>'<@'+x+'>').join(', ')+'\\nDíj: **'+fmt(t.fee)+' kredit/fő**\\nÁllapot: **'+(t.status==='open'?'Nevezés nyitva':'Folyamatban')+'**')],ephemeral:true});return true
  }
  if(t.host!==i.user.id){await i.reply({content:'Csak a szervező indíthatja.',ephemeral:true});return true}
  if(t.status!=='open'||t.players.length<2){await i.reply({content:'Legalább két játékos kell, és a bajnokság még ne legyen elindítva.',ephemeral:true});return true}
  t.status='running';let round=t.players.slice(),roundNo=1,report=[];
  while(round.length>1){const next=[];for(let n=0;n<round.length;n+=2){if(n+1>=round.length){next.push(round[n]);report.push('**'+roundNo+'. kör:** <@'+round[n]+'> erőnyerő.');continue}const a=1+Math.floor(Math.random()*6),b=1+Math.floor(Math.random()*6),winner=a===b?(Math.random()<.5?round[n]:round[n+1]):a>b?round[n]:round[n+1];next.push(winner);report.push('**'+roundNo+'. kör:** <@'+round[n]+'> ('+a+') vs <@'+round[n+1]+'> ('+b+') → <@'+winner+'> továbbjut.')}round=next;roundNo++}
  const champ=round[0],pot=t.players.length*t.fee,cp=player(i.guildId,champ);cp.balance+=pot;cp.net+=pot;cp.wins++;t.status='finished';t.winner=champ;t.pot=pot;save();
  await i.reply({embeds:[emb('🏆 Bajnokság végeredménye',report.join('\\n')+'\\n\\nGyőztes: <@'+champ+'> • Nyeremény: **'+fmt(pot)+' kredit**')]});return true
 }

 if(action.startsWith('duel-accept:')||action.startsWith('duel-decline:')){
  const accept=action.startsWith('duel-accept:'),id=action.slice(12),d=g.tables['duel-'+id];
  if(!d||d.status!=='pending'){await i.reply({content:'Ez a kihívás már nem aktív.',ephemeral:true});return true}
  if(i.user.id!==d.opponent){await i.reply({content:'Ezt a kihívást csak a meghívott játékos kezelheti.',ephemeral:true});return true}
  if(!accept){d.status='declined';save();await i.update({content:'A kihívást elutasították.',components:[]});return true}
  const a=player(i.guildId,d.host),b=player(i.guildId,d.opponent);
  if(a.balance<d.stake||b.balance<d.stake){d.status='cancelled';save();await i.update({content:'A párbaj megszakadt: valamelyik játékosnak már nincs elegendő kreditje.',components:[]});return true}
  a.balance-=d.stake;b.balance-=d.stake;a.games++;b.games++;a.net-=d.stake;b.net-=d.stake;
  let av,bv,detail='';
  if(d.kind==='dice'){av=1+Math.floor(Math.random()*6);bv=1+Math.floor(Math.random()*6);detail='🎲 Dobások: <@'+d.host+'> **'+av+'**, <@'+d.opponent+'> **'+bv+'**.'}
  else {av=Math.random()<.5?0:1;bv=1-av;detail='🪙 Eredmény: <@'+d.host+'> **'+(av?'FEJ':'ÍRÁS')+'**, <@'+d.opponent+'> **'+(bv?'FEJ':'ÍRÁS')+'**.'}
  d.status='finished';
  if(av===bv){a.balance+=d.stake;b.balance+=d.stake;a.net+=d.stake;b.net+=d.stake;detail+='\\nDöntetlen! Mindkét tét visszajár.'}
  else {const winner=av>bv?a:b,loser=av>bv?b:a;winner.balance+=d.stake*2;winner.net+=d.stake*2;winner.wins++;loser.losses++;detail+='\\n🏆 Győztes: <@'+(av>bv?d.host:d.opponent)+'> — **+'+fmt(d.stake*2)+' kredit**.'}
  save();await i.update({content:null,embeds:[emb('⚔️ 1v1 párbaj végeredménye',detail+'\\nTét: **'+fmt(d.stake)+' kredit/fő**')],components:[]});return true
 }

 if(g.settings.enabled===false){await i.reply({content:'A kaszinó jelenleg szünetel.',ephemeral:true});return true}
 if(['slot','roulette','blackjack','dice','coin'].includes(action)){await play(i,action);return true}
 if(action==='profile'){const p=player(i.guildId,i.user.id);save();await i.reply({embeds:[emb('👤 Kaszinóprofil','Játékos: **'+i.user.username+'**\nEgyenleg: **'+fmt(p.balance)+' kredit**\nJátékok: **'+p.games+'**\nGyőzelmek: **'+p.wins+'**\nVereségek: **'+p.losses+'**\nNettó eredmény: **'+(p.net>=0?'+':'-')+fmt(Math.abs(p.net))+' kredit**')],ephemeral:true});return true}
 if(action==='daily'){const p=player(i.guildId,i.user.id),now=Date.now(),day=86400000;if(now-p.lastDaily<day){const left=day-(now-p.lastDaily);await i.reply({content:'A napi bónuszt már felvetted. Várj még '+Math.floor(left/3600000)+' óra '+Math.ceil(left%3600000/60000)+' percet.',ephemeral:true});return true}p.lastDaily=now;p.balance+=DAILY;save();await i.reply({embeds:[emb('🎁 Napi bónusz','Jóváírtunk **'+fmt(DAILY)+' kreditet**. Egyenleged: **'+fmt(p.balance)+' kredit**.',0x3BA55D)],ephemeral:true});return true}
 if(action==='top'){const rows=Object.entries(g.players).sort((a,b)=>b[1].balance-a[1].balance).slice(0,10),desc=rows.length?rows.map((r,n)=>'**'+(n+1)+'.** <@'+r[0]+'> — '+fmt(r[1].balance)+' kredit').join('\n'):'Még nincs rangsorolt játékos.';await i.reply({embeds:[emb('🏆 Kaszinó toplista',desc)],ephemeral:true});return true}
 if(action==='roulette-table'){
  const id=Date.now()+'-'+i.user.id;
  g.tables[id]={host:i.user.id,players:{},status:'open',createdAt:Date.now()};save();
  const rows=[
   new ActionRowBuilder().addComponents(
    new ButtonBuilder().setCustomId('casino:rjoin:red:'+id).setLabel('Piros').setEmoji('🔴').setStyle(ButtonStyle.Danger),
    new ButtonBuilder().setCustomId('casino:rjoin:black:'+id).setLabel('Fekete').setEmoji('⚫').setStyle(ButtonStyle.Secondary)),
   new ActionRowBuilder().addComponents(
    new ButtonBuilder().setCustomId('casino:rspin:'+id).setLabel('Rulett megpörgetése').setEmoji('🎡').setStyle(ButtonStyle.Success))
  ];
  await i.reply({embeds:[emb('🎡 Közös rulettasztal','Házigazda: '+i.user+'\\nTét: **100 kredit/fő**\\nVálassz oldalt: piros vagy fekete. Legfeljebb 10 játékos csatlakozhat.\\nA házigazda indítja a pörgetést.')],components:rows});return true
 }
 if(action.startsWith('rjoin:')){
  const parts=action.split(':'),side=parts[2],id=parts.slice(3).join(':'),t=g.tables[id],p=player(i.guildId,i.user.id);
  if(!t||t.status!=='open'){await i.reply({content:'Ez a rulettasztal már lezárult.',ephemeral:true});return true}
  if(!['red','black'].includes(side)){await i.reply({content:'Érvénytelen választás.',ephemeral:true});return true}
  if(t.players[i.user.id]){await i.reply({content:'Már megtetted a tégedet ezen az asztalon.',ephemeral:true});return true}
  if(Object.keys(t.players).length>=10){await i.reply({content:'Az asztal megtelt (10 játékos).',ephemeral:true});return true}
  if(p.balance<100){await i.reply({content:'Nincs elég kredited a 100 kredites téthez.',ephemeral:true});return true}
  p.balance-=100;p.games++;p.net-=100;p.wagered=(p.wagered||0)+100;t.players[i.user.id]=side;save();
  await i.reply({content:'Beszálltál a közös rulettbe: **'+(side==='red'?'PIROS':'FEKETE')+'**. Levontunk 100 kreditet. Egyenleged: **'+fmt(p.balance)+' kredit**.',ephemeral:true});return true
 }
 if(action.startsWith('rspin:')){
  const id=action.slice(6),t=g.tables[id];
  if(!t||t.status!=='open'){await i.reply({content:'Ez az asztal már lezárult.',ephemeral:true});return true}
  if(t.host!==i.user.id){await i.reply({content:'A rulettet csak az asztal házigazdája pörgetheti meg.',ephemeral:true});return true}
  const entries=Object.entries(t.players);
  if(entries.length<2){await i.reply({content:'Legalább két játékosnak kell csatlakoznia.',ephemeral:true});return true}
  t.status='finished';
  const n=Math.floor(Math.random()*37),color=n===0?'green':n%2===0?'red':'black';
  const lines=entries.map(([uid,side])=>{
   const p=player(i.guildId,uid),won=color!=='green'&&side===color,payout=won?190:0;
   p.balance+=payout;p.net=(p.net||0)+payout;if(won)p.wins++;else p.losses++;
   return (won?'🟢':'🔴')+' <@'+uid+'> — '+(side==='red'?'piros':'fekete')+' — '+(won?'NYERT (+190 kredit)':'vesztett');
  });
  save();
  await i.update({embeds:[emb('🎡 Közös rulett eredménye','A kerék száma: **'+n+'** — **'+(color==='green'?'ZÖLD':color==='red'?'PIROS':'FEKETE')+'**\\n\\n'+lines.join('\\n')+'\\n\\nMinden játékos saját egyenlegén került elszámolásra.')],components:[]});return true
 }
 return false;
}
module.exports={casinoCommands,handleCasinoInteraction};
