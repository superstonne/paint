/* 内容：颜色、每张画能玩的零件、所有要说的话。加一张画，在 INFO 里加一条，再到 export-english.js 重新打包。
   这个文件不碰网页，配音工具也直接读它。每句：[谁说的, 中文, 英文]，中文只在一直点不对时才念 */
const HUES=[['red','#ff3b30','红色'],['orange','#ff9f0a','橙色'],['yellow','#ffd60a','黄色'],['light-green','#8fd14f','草绿色'],['green','#34c759','绿色'],['light-blue','#5ac8fa','天蓝色'],['blue','#0a84ff','蓝色'],['purple','#a259e6','紫色'],['pink','#ff8fa3','粉色'],['peach','#ffd9b8','肤色'],['brown','#a2845e','棕色'],['gray','#8e8e93','灰色'],['black','#1c1c1e','黑色'],['white','#ffffff','白色']].map(([id,hex,zh])=>({id,hex,zh,en:id.replace('-',' ')}));
/* 每张画认一个简单的词，霸王龙、三角龙都叫 dinosaur。没列的（空白、数字、汉字、自己加的图）不玩英语 */
const NOUNS={cat:'cat',bear:'bear',fish:'fish',butterfly:'butterfly',car:'car',rocket:'rocket',boat:'boat',flower:'flower',rainbow:'rainbow',tree:'tree','ice cream':'icecream',cake:'cake',
  superhero:'starhero cathero bunnyhero',robot:'robot',monster:'oneeye spiky slime',spaceship:'ufo',
  dinosaur:'trex trike brachio stego spino raptor ankylo para pachy dilo carno cryo bary coryth styraco proto kentro diplo amarga galli theri ovi hatch count1 count2 count4',animal:'ptera mosa ichthyo plesio',bird:'archae',
  egg:'count3 count8 count10',cloud:'count5 t-rain',heart:'count7 t-heart',star:'count9 t-star',planet:'earth mars jupiter saturn uranus neptune venus mercury',moon:'moon',sun:'sunface',astronaut:'astronaut',
  house:'cottage treehouse mushhouse igloo candyhouse yurt',castle:'castle herobase starland',tent:'tent',tower:'lighthouse tower eiffel bigben pisa',building:'tiantan taj opera basil',wall:'greatwall',pyramid:'pyramid',windmill:'windmill',mountain:'fuji',
  caterpillar:'t-bug',circle:'t-sun',triangle:'t-pizza',square:'t-gift',snail:'t-snail',crown:'t-crown',octopus:'octopus',crab:'crab',turtle:'turtle',whale:'whale',seahorse:'seahorse',jellyfish:'jelly',shell:'pearl',mermaid:'mermaid',
  princess:'princess',unicorn:'unicorn',fairy:'pixie',carriage:'carriage',wand:'wand',dragon:'babydragon',dress:'gown',frog:'frogprince'};
NOUNS.fish+=' count6';NOUNS.rainbow+=' t-rainbow';
const ZH={cat:'小猫',bear:'小熊',fish:'小鱼',butterfly:'蝴蝶',car:'小汽车',rocket:'火箭',boat:'小船',flower:'花朵',rainbow:'彩虹',tree:'大树','ice cream':'冰淇淋',cake:'蛋糕',superhero:'超级英雄',robot:'机器人',monster:'小怪兽',spaceship:'飞船',dinosaur:'恐龙',animal:'小动物',bird:'小鸟',egg:'蛋',cloud:'云朵',heart:'爱心',star:'星星',planet:'星球',moon:'月亮',sun:'太阳',astronaut:'宇航员',house:'房子',castle:'城堡',tent:'帐篷',tower:'高塔',building:'大房子',wall:'城墙',pyramid:'金字塔',windmill:'风车',mountain:'大山',caterpillar:'毛毛虫',circle:'圆形',triangle:'三角形',square:'正方形',snail:'蜗牛',crown:'皇冠',octopus:'章鱼',crab:'螃蟹',turtle:'海龟',whale:'鲸鱼',seahorse:'海马',jellyfish:'水母',shell:'贝壳',mermaid:'美人鱼',princess:'公主',unicorn:'独角兽',fairy:'小仙女',carriage:'马车',wand:'魔法棒',dragon:'小龙',dress:'裙子',frog:'青蛙'};
const WORD={};for(const n in NOUNS)for(const id of NOUNS[n].split(' '))WORD[id]=n;
const key=n=>n.replace(' ','-'),the=n=>(n==='sun'||n==='moon'?'the ':/^[aeiou]/.test(n)?'an ':'a ')+n;
/* 仔细做过的画：main 是主角最大的几块，决定 “It's a blue fish”；els 是能单独玩的零件，r 是画纸上的第几块，act 是它怎么动；toy 是专属小游戏。
   没写在这里的画也能玩：找颜色、听口令，数一数的画点着数 */
const INFO={
  fish:{main:[6],toy:'bubbles',els:{tail:{r:[5],act:'flap',zh:'尾巴'},eye:{r:[11],act:'blink',zh:'眼睛'},bubbles:{r:[0,1,2],act:'pop',zh:'泡泡'}}},
  car:{main:[6],toy:['go','beep','stop','go'],els:{wheels:{r:[9,10,11,12],act:'spin',zh:'轮子'},windows:{r:[4,5],act:'blink',zh:'车窗'},sun:{r:[1],act:'glow',zh:'太阳'},cloud:{r:[2],act:'rain',zh:'云朵'}}},
  cat:{main:[4],els:{ears:{r:[0,1,2,3],act:'flap',zh:'耳朵'},eyes:{r:[5,6],act:'blink',zh:'眼睛'},nose:{r:[9],act:'sneeze',zh:'鼻子'},bow:{r:[10,11,12],act:'twirl',zh:'领结'}}},
  flower:{main:[6,7,8,9,10,11],toy:'grow',els:{sun:{r:[0],act:'glow',zh:'太阳'},cloud:{r:[1],act:'rain',zh:'云朵'},leaves:{r:[3,4],act:'flap',zh:'叶子'},petals:{r:[6,7,8,9,10,11],act:'twirl',zh:'花瓣'}}},
  rainbow:{toy:'stripes',els:{sun:{r:[0],act:'glow',zh:'太阳'},clouds:{r:[7,8],act:'rain',zh:'云朵'}}}};
const PLAIN={els:{}},infoOf=id=>INFO[id]||(/^count/.test(id)?{toy:'count',els:{}}:PLAIN);
/* 课程：一个单元 4 个词，听懂 3 个就进下一单元。画是推荐的，涂别的画也一样问这些词、一样算进度 */
const UNITS=[
  {zh:'颜色',words:['red','blue','green','yellow'],pages:['fish','car','cat','flower','rainbow']},
  {zh:'动物',words:['cat','fish','bear','butterfly'],pages:['cat','fish','bear','butterfly']},
  {zh:'玩具',words:['car','rocket','boat','robot'],pages:['car','rocket','boat','robot']},
  {zh:'户外',words:['sun','tree','flower','rainbow'],pages:['sunface','tree','flower','rainbow']},
  {zh:'形状',words:['circle','triangle','square','star'],pages:['t-sun','t-pizza','t-gift','t-star']},
  {zh:'海洋',words:['crab','turtle','whale','octopus'],pages:['crab','turtle','whale','octopus']},
  {zh:'童话',words:['princess','dragon','unicorn','crown'],pages:['princess','babydragon','unicorn','t-crown']},
  {zh:'房子',words:['house','castle','tent','tower'],pages:['cottage','castle','tent','lighthouse']}];
const FIRST=UNITS[0].words,PASS=3;
const NUMBERS=['One','Two','Three','Four','Five','Six','Seven','Eight','Nine','Ten'],NUM_ZH='一二三四五六七八九十';
const DO={go:['Go!','开车！','🟢'],stop:['Stop!','停车！','🔴'],beep:['Beep beep!','按喇叭！','📣'],jump:['Jump!','跳一跳！','⬆️'],sleep:['Go to sleep!','睡觉啦！','🌙'],dance:["Let's dance!",'跳舞！','🎵'],rain:['Rain, please!','下点雨吧！'],shine:['Sunshine, please!','出太阳吧！'],
  run:['Run!','跑起来！'],fly:['Fly!','飞起来！'],swim:['Swim!','游一游！'],spin:['Turn around!','转个圈！'],hide:['Hide!','藏起来！'],big:['So big!','变大！'],small:['So small!','变小！'],roar:['Roar!','大吼一声！'],glow:['Shine!','亮起来！'],eat:['Yum yum!','吃一口！']};
/* 没有专属小游戏的画，按钮跟着画变：会飞的飞、会游的游、好吃的吃。每次从里面换三个，先给按得少的；big small 是一对，一起出现 */
const MOVES=[['cat bear frog snail caterpillar princess crown dress','jump,run,sleep,hide,dance,spin'],['dinosaur monster dragon','roar,run,jump,big small,sleep'],
  ['fish turtle whale crab seahorse jellyfish octopus mermaid shell','swim,spin,hide,sleep,big small'],['butterfly bird rocket spaceship fairy superhero unicorn','fly,spin,hide,big small,sleep'],
  ['star planet sun moon heart cloud rainbow wand astronaut','glow,fly,spin,hide,big small'],['cake ice-cream egg','eat,spin,jump,big small'],['robot','dance,spin,jump,run,big small'],['boat carriage','run,spin,big small,hide'],
  ['house castle tent tower building wall pyramid windmill mountain','big small,glow,dance,hide'],['tree flower circle triangle square','big small,spin,dance,hide,jump']],
  SPECIAL={ptera:'fly,roar,spin,sleep',mosa:'swim,roar,big small,sleep',ichthyo:'swim,spin,hide,sleep',plesio:'swim,hide,big small,sleep','t-pizza':'eat,spin,big small'},
  movesOf=id=>(SPECIAL[id]||(MOVES.find(m=>m[0].split(' ').includes(WORD[id].replace(' ','-')))||[0,'jump,dance,spin,hide'])[1]).split(',').map(q=>q.split(' '));
const LINES={wow:['narr','哇！','Wow!'],yes:['narr','对啦！','Yes!'],oops:['narr','再找找！','Oops!'],today:['narr','今天认识了这些词！',"Today's words!"],sayhi:['narr','跟它打个招呼吧！','Say hello!'],bye:['narr','再见！','Bye-bye!'],pick:['narr','想涂哪一张？','Pick a picture!'],party:['narr','大家都来啦！',"Look! Everyone is here!"],
  /* 彩虹这几句改编自 The Rainbow，作者 Ursula Nafula，African Storybook，CC BY 4.0 */
  'rb-many':['narr','彩虹有好多颜色。','The rainbow has many colors.'],'rb-end':['narr','这些颜色真漂亮！','The colors are so beautiful!'],'its-rainbow':['narr','这是彩虹！',"It's a rainbow!"]};
/* 每个词由谁来说：四个声音轮着用，同一个词一直是同一个声音 */
const CREW=['fish','car','cat','flower'],who=n=>CREW.includes(n)?n:CREW[Object.keys(NOUNS).indexOf(n)%4];
for(const n in NOUNS){const k=key(n),z=ZH[n];LINES['w-'+k]=['narr',z,n];LINES['hello-'+k]=[who(n),`你好，我是${z}！`,`Hello! I'm ${the(n)}!`];LINES['me-'+k]=[who(n),`咚咚咚，是我，${z}！`,`Knock, knock! It's me, the ${n}!`];LINES['find-'+k]=['narr',`${z}在哪儿？`,`Where is the ${n}?`];LINES['its-'+k]=['narr',`这是${z}！`,`It's ${the(n)}!`]}
const ONE=e=>!/s$/.test(e);
for(const p in INFO){const I=INFO[p],n=WORD[p];if(I.main)for(const h of HUES)LINES[`its-${p}-${h.id}`]=['narr',`这是${h.zh}的${ZH[n]}！`,`It's ${/^[aeiou]/.test(h.en)?'an':'a'} ${h.en} ${n}!`];
  for(const e in I.els){LINES['touch-'+e]=['narr',`碰一碰${I.els[e].zh}！`,`Touch the ${e}!`];LINES['that-'+e]=['narr',`这是${I.els[e].zh}！`,ONE(e)?`That's the ${e}!`:`Those are the ${e}!`]}}
NUMBERS.forEach((n,i)=>{LINES['n-'+(i+1)]=['narr',NUM_ZH[i],n+'!']});LINES.count=['narr','我们来数一数！',"How many? Let's count!"];
for(const h of HUES){LINES['c-'+h.id]=['narr',h.zh,h.en];LINES['where-'+h.id]=['narr',`${h.zh}在哪儿？`,`Where is ${h.en}?`];LINES['is-'+h.id]=['narr',`这是${h.zh}！`,`This is ${h.en}!`];LINES['see-'+h.id]=['narr',`你看见了${h.zh}。`,`You see ${h.en}.`];LINES['pop-'+h.id]=['narr',`戳破${h.zh}的泡泡！`,`Pop the ${h.en} bubble!`]}
/* 场景里它说的话，用它自己的声音。第四个是还没配音时先借用的声音 */
const ASKS={feed:{hello:["我肚子饿啦！","I'm hungry!"],ask:h=>[`我要${h.zh}的！`,`${h.en[0].toUpperCase()+h.en.slice(1)}, please!`],end:['吃饱啦，谢谢你！',"I'm full! Thank you!"],stand:'c-'},
  hide:{hello:['我们来捉迷藏！',"Let's play hide-and-seek!"],ask:h=>[`我在${h.zh}的后面！`,`I'm behind the ${h.en} one!`],here:['我在这儿！','Here I am!'],end:['真好玩！','That was fun!'],stand:'where-'}};
for(const s in ASKS)for(const w of CREW){const A=ASKS[s];for(const k of ['hello','here','end'])if(A[k])LINES[`${s}-${k}-${w}`]=[w,...A[k]];for(const c of FIRST){const h=HUES.find(h=>h.id===c);LINES[`${s}-${c}-${w}`]=[w,...A.ask(h),A.stand+c]}}
for(const d in DO)LINES['do-'+d]=['narr',DO[d][1],DO[d][0]];
/* 说：它先说，她再说。听懂了才算 */
Object.assign(LINES,{'your-turn':['narr','你也说一遍！','Your turn!'],'say-again':['narr','再说一遍！','Say it again!'],'good-try':['narr','说得真努力！','Good try!']});
/* 识别器常把这几个词听成同音的，也算听懂 */
/* 三个字母的词差一个字母不自动算，常见的在这里列出来 */
const SOUNDS_LIKE={red:['read','redd','wred','rad','rid','wed','ret'],blue:['blew','bloo','blow'],green:['greene','grin','grain'],yellow:['yello','hello','yellows'],cat:['kat','cap','cut','kit','cad'],fish:['fishes','fist'],car:['cars','ka','caw','core','call'],flower:['flour','flowers'],rainbow:['rain bow'],bear:['bare','bair','bar','beer'],sun:['son','sung'],tree:['three','tea'],boat:['both','bought'],tent:['ten','tint']};
/* 还没配上音的：火山语音 2026-12-20 起拒绝合成，这几句先用 iPad 自带的声音念。配好后运行 voice.py 英语，再把这里清空 */
const UNVOICED=["yes", "oops", "today", "feed-hello-fish", "feed-end-fish", "feed-red-fish", "feed-blue-fish", "feed-green-fish", "feed-yellow-fish", "feed-hello-car", "feed-end-car", "feed-red-car", "feed-blue-car", "feed-green-car", "feed-yellow-car", "feed-hello-cat", "feed-end-cat", "feed-red-cat", "feed-blue-cat", "feed-green-cat", "feed-yellow-cat", "feed-hello-flower", "feed-end-flower", "feed-red-flower", "feed-blue-flower", "feed-green-flower", "feed-yellow-flower", "hide-hello-fish", "hide-here-fish", "hide-end-fish", "hide-red-fish", "hide-blue-fish", "hide-green-fish", "hide-yellow-fish", "hide-hello-car", "hide-here-car", "hide-end-car", "hide-red-car", "hide-blue-car", "hide-green-car", "hide-yellow-car", "hide-hello-cat", "hide-here-cat", "hide-end-cat", "hide-red-cat", "hide-blue-cat", "hide-green-cat", "hide-yellow-cat", "hide-hello-flower", "hide-here-flower", "hide-end-flower", "hide-red-flower", "hide-blue-flower", "hide-green-flower", "hide-yellow-flower", "do-run", "do-fly", "do-swim", "do-spin", "do-hide", "do-big", "do-small", "do-roar", "do-glow", "do-eat", "your-turn", "say-again", "good-try"];
/* 哪几句要配中文：一直点不对时的帮助，还有最后的小结 */
const HELP=/^((where|touch|pop|do|find|me|feed|hide)-|today$)/;
