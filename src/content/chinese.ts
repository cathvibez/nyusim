import { dialogue } from './chineseDialogue';
import { templates } from './chineseTemplates';

// English is the source language. Leave unknown lines and proper names intact.
const labels: Record<string, string> = {
  ...dialogue,
  'Mom’s photo':'妈妈的照片','Mom’s luggage photo':'妈妈拍的行李照','Match the last three digits':'核对行李牌末三位',
  'Start with the silver case.':'先找银色行李箱。','Three red bows. Check the tag numbers!':'三个红蝴蝶结。记得核对行李牌！',
  'Try again. Check all three digits.':'再试一次。三位数字都要核对。','Match! Lift the bag.':'对上了！提起行李吧。',
  'Same ribbon, different owner!':'蝴蝶结一样，主人不一样！','Silver roller':'银色拉杆箱','Ivory trunk':'象牙白大箱子','Rose suitcase':'玫瑰色行李箱',
  'Let it pass':'放回去','Back to belt':'回到转盘','Lift bag':'提起行李','Lift when the handle hits green.':'把手进入绿色区域时提起行李。',
  'Try again when the handle hits green.':'等把手进入绿色区域再试一次。',
  'Balanced':'平衡','Pulls left':'向左偏','Pulls right':'向右偏','Top-heavy':'重心偏高','Low load':'重心低',
  'Strap':'绑紧','Unstrap':'解开','Move strap':'换绑带位置','Strap off.':'绑带已解开。','Secured for the turns.':'绑好了，拐弯也放心。',
  'Tap the wobbling bag to strap it down.':'点选晃动的行李，再用绑带固定。','Ready to roll.':'可以出发了。','One strap for the whole load.':'整车只有一条绑带。',
  'Next stop, passenger pickup!':'下一站，接机区！','Baggage carts':'行李车区','Floor seam':'地板接缝',
  'Steer left':'左转','Steer right':'右转','Brake':'刹车','Release':'松开','Repack':'重新装车',
  'Bumped the barrier. Tap the gap to try again.':'撞到围栏了。点空隙再试一次。','Steer through the gap.':'从空隙中穿过。',
  'Brake for the seam.':'过接缝时踩刹车。','Follow the opening.':'跟着空隙走。','Tap the floor to continue.':'点地面继续。','Tap the gap or drag the trolley.':'点空隙或拖动行李车。',
  'Citi Bike': '共享单车', '📸 Tourist Dad': '📸 游客爸爸', '🛡️ Officer Reggie': '🛡️ Reggie 警官',
  '妈妈　·　宝宝，长大了想做什么呀？': '妈妈',
  'York St': '约克街', 'High St': '高街', 'B’way–Lafayette': '百老汇–拉法叶街',
  '2 Av': '第二大道', 'Delancey St': '德兰西街', 'East B’way': '东百老汇', 'Canal St': '坚尼街',
  'Chambers St': '钱伯斯街', 'Fulton St': '富尔顿街', 'Spring St': '斯普林街', 'World Trade Ctr': '世贸中心',
  'Grand St': '格兰街', 'DeKalb Av': '迪卡尔布大道', 'Atlantic Av': '大西洋大道', 'Essex St': '埃塞克斯街',
  'Marcy Av': '马西大道', '14 St': '第14街', 'Atlantic Av–Barclays': '大西洋大道–巴克莱中心',
  'YORK ST': '约克街', 'HIGH ST': '高街', 'DEKALB AV': '迪卡尔布大道', 'ATLANTIC AV–BARCLAYS': '大西洋大道–巴克莱中心', 'MARCY AV': '马西大道',
  'Lost & Found': '失物招领', 'Park Archivist': '公园档案员', '??? · hard': '??? · 困难',
  'Things people lost around the Square. Some glint, some really don’t. Walk over one to pick it up.': '广场上的失物有些会闪光，有些很难发现。走过去就能捡起来。',
  'The handbag hangs from the handle.': '手提包已挂在推车把手上。', 'Drop inside the trolley or tap an open column.': '把行李拖到推车内，或点选空位。',
  'The gift is creaking! Put it above the heavy cases.': '礼物被压得嘎吱响！把它放在重箱子上面。',
  'That edge needs more support.': '这一边没有托稳。', 'The trolley tips. Move some weight toward the other wheel.': '推车歪了。把一些重物移到另一个轮子那边。',
  'The porter follows with the second trolley.': '搬运工推着第二辆车跟在后面。', 'June straightens the bear’s ear. “See you in the Square?”': 'June 扶正小熊的耳朵。“广场见？”',
  'June holding the shopping bag': 'June 提着购物袋', 'Baggage hall · three carousels': '行李大厅 · 三个转盘', 'Baggage hall': '行李大厅',
  'International arrivals · tap the floor to walk': '国际到达 · 点地面行走', 'Luggage trolley': '行李推车', 'Baggage hall · trolley bay': '行李大厅 · 推车区',
  'Passenger pickup': '接机区', 'Push trolley through the doors': '推车穿过大门', 'AirTrain ↗': '机场快线 ↗',
  'Two suitcases, three transfers… how much is a cab?': '两个行李箱，还得换乘三次……打车要多少钱？',
  'Get in the rear passenger door': '从后排车门上车', 'Dad’s message': '爸爸的信息', 'Preview first night →': '预览第一晚 →',
  'Green suitcase': '绿色行李箱', 'Blue suitcase': '蓝色行李箱', 'Coffee suitcase': '咖啡色行李箱',
  'Grandma stayed up for the whole concert. She waved every time you looked at the phone.': '外婆熬夜看完了整场音乐会。你每次看手机，她都在挥手。',
  'Call Dad tomorrow about tuition. Write down rent and meals.': '明天给爸爸打电话谈学费。记下房租和饭钱。',
  'Call Grandma in the morning. Stay in New York for class.': '早上给外婆打电话。留在纽约上课。',
  'Make tea and call home again when the park gets quiet.': '泡壶茶，等公园安静下来再给家里打电话。',
  '★ Photo saved · Phone → Polaroids': '★ 照片已保存 · 手机 → 拍立得', '抓周 · My first birthday': '抓周 · 我的周岁生日',
  'Tourist Dad’s list: five famous NYC spots. Start at the 📸 sign by the Arch.': '游客爸爸列了五个纽约著名景点。从拱门旁的 📸 标记开始吧。',
  '🎫 No MetroCard': '🎫 无地铁卡', '🎫 MetroCard': '🎫 地铁卡', MetroCard: '地铁卡', '7-Day Unlimited': '7天无限次卡',
  'new card fee $1': '新卡费 $1', 'Time conflicts': '时间冲突', 'No card': '无卡', 'Brooklyn': '布鲁克林',
  'Jazz Hands': '爵士钢琴', 'Lunch Rush': '午餐高峰', 'AirPod Heist': '夺回耳机', 'Look-Alikes': '撞脸大赛',
  'Squirrel Whisperer': '松鼠密语', 'The Big Opening': '华丽开场', 'Park final': '公园决赛',
  "Hi!! It's the dad from the park. Our list:": '你好！！我是公园里的那位爸爸。我们的清单：',
  'camera': '相机', 'ICED COFFEE': '冰咖啡', CAMERA: '相机', AIRPODS: 'AirPods',
  'Staff': '员工餐', 'Tip $1': '小费 $1', 'Quit (Esc)': '退出 (Esc)', 'Quit mini-game (Esc)': '退出小游戏 (Esc)',
  'Quit': '退出', 'Take the Arch photo': '拍摄拱门照片', 'The Arch': '华盛顿广场拱门',
  'Manhattan Bridge from DUMBO': '从 DUMBO 望向曼哈顿大桥', 'Brooklyn Bridge walk': '漫步布鲁克林大桥',
  'Summer Streets on Park Ave': '公园大道夏日步行街', 'Bethesda Terrace': '毕士达露台',
  'Find the 📸 photo spot just south of the Arch.': '到拱门南侧找 📸 拍照点。',
  'Take the subway from W 4 St to DUMBO. Which train? That’s the puzzle.': '从西四街站坐地铁去 DUMBO。坐哪条线？这就是谜题。',
  'Coming soon: walk the bridge back from DUMBO.': '即将开放：从 DUMBO 沿大桥走回来。',
  'Coming soon: one summer Saturday Park Ave closes to cars. Free Citi Bikes that day.': '即将开放：夏季的一个周六，公园大道将禁止机动车通行，当天可免费骑行。',
  'Coming soon: take the subway uptown.': '即将开放：乘地铁北上。', 'Washington St, Brooklyn': '布鲁克林华盛顿街',
  'wallet': '钱包', 'suitcase': '行李箱', 'calligraphy brush': '毛笔', 'abacus': '算盘', 'book': '书', 'microphone': '麦克风', 'stethoscope': '听诊器', 'gold ingot': '金元宝',
  'Keep the quiet ending': '保留轻柔结尾', 'Keep the bright ending': '保留明亮结尾',
  'You did. Grandpa moved it to the other side of the blanket to see if you’d pick it again. You crawled right over him.': '是啊。爷爷把它换到毯子另一头，想看看你还会不会选它。你直接从他身上爬过去了。',
  'W 4 ST': '西四街', 'WSP E': '广场东', 'WSP S': '广场南', 'Brooklyn Bridge': '布鲁克林大桥', 'Central Park': '中央公园', 'Park Avenue': '公园大道',
  'Turnstile · W 4 St': '西四街站 · 闸机', 'Confirm OMNY Tap': '确认 OMNY 感应支付', 'Tap your credit card': '感应信用卡付款',
  'Swipe your MetroCard': '刷地铁卡', 'Swipe 7-Day Unlimited (Free)': '刷 7 天无限次卡（免费）', 'Confirm MetroCard swipe': '确认刷地铁卡',
  'You don’t have one yet': '你还没有地铁卡', 'Not enough on it. Top up at the machine.': '余额不足。请到售卡机充值。',
  'Use the MetroCard machine': '使用地铁卡售卡机', 'Buy a new card, add value, or get 7-Day Unlimited.': '购卡、充值或购买 7 天无限次卡。',
  'Step back': '退回', 'Insufficient funds in your wallet.': '钱包余额不足。', 'MetroCard swiped. GO!': '刷卡成功，请通行！',
  'Unlimited pass swiped ($0.00 deducted). GO!': '无限次卡刷卡成功，扣款 $0.00。请通行！',
  'Student Center › Enrollment › Shopping Cart': '学生中心 › 选课 › 购物车', 'Class Search · Spring 2027': '课程搜索 · 2027 年春季',
  'Class Search': '课程搜索', 'My Schedule': '我的课表', 'Spring 2027': '2027 年春季', '‹ Home': '‹ 主屏幕',
  'Choose a class to move into Goddard Hall.': '先选一门课，再入住 Goddard 宿舍。',
  'Your first class at Silver sends you to Brooklyn for a bridge photo.': '在 Silver 上完第一堂课，你就要去布鲁克林拍大桥了。',
  'Build your week before the 9 AM rush.': '上午九点抢课前，先排好课表。',
  'Aim for 16–18 credits. Seats start filling at 9 AM.': '建议选 16–18 学分。上午九点开始抢课。',
  'Find the loop that greets every student.': '找出能向每位同学问好的循环。',
  'Choose the line that brings a city street to life.': '选出让城市街景跃然纸上的句子。',
  'Hunt for firsthand clues in a sailor’s story.': '从水手的故事中寻找第一手线索。',
  'Read the slope at the top of a hill.': '看图判断山顶的斜率。',
  'Connect changes in position to velocity.': '找出位置变化与速度的关系。',
  'Follow one voice through a noisy café.': '从嘈杂的咖啡馆中辨认一个人的声音。',
  'Weigh a paid shift against study time.': '在打工挣钱和学习时间之间做取舍。',
  'Spot the detail that pulls your eye into a painting.': '找出画中吸引你视线的细节。',
  'Introduce yourself to a classmate in French.': '用法语向同学介绍自己。',
  'Learn how to check your partner’s gear.': '学习检查搭档的攀岩装备。',
  'Seven classes selected. Remove one to make room.': '已选七门课。先移除一门再添加。',
  'Review classes': '核对课程', 'Review your week': '核对一周课表', 'Edit classes': '修改选课', 'No fee': '免费',
  'You’re enrolled!': '选课成功！', 'Saved to Calendar': '已保存到日历', 'Weekly schedule': '每周课表',
  'Next exam': '下次考试', 'Next class': '下一堂课',
  'One-time welcome class. Meet Reggie at Silver for your Brooklyn photo assignment.': '这是一次性的迎新课。去 Silver 找 Reggie 领取布鲁克林摄影作业。',
  'Include every class you want to keep. A successful registration replaces your schedule.': '请选上所有想保留的课程。选课成功后，新课表将替换原课表。',
  'Course, code or professor': '课程、代码或教授', 'Search classes': '搜索课程', 'No matching classes.': '未找到匹配的课程。',
  'Close Albert': '关闭 Albert', '8:41 AM · appointment 9:00 AM': '上午8:41 · 选课时间为上午9:00',
  'Add classes to your': '请在上午 9 点选课前把课程加入', 'Shopping Cart': '购物车',
  'before your 9:00 AM appointment. Pro tip: the cart does': '。注意：购物车', not: '不会',
  'reserve a seat. Watch for time conflicts. Aim for 16–18 credits.': '保留名额。注意时间冲突，建议选 16–18 学分。',
  Class: '课程', 'Days & Times': '上课时间', Room: '教室', Cr: '学分', Seats: '名额', Select: '选择', Closed: '已满',
  'Add to cart': '加入购物车', Remove: '移除', '9 AM login →': '上午 9 点登录 →', 'NYU Login': '纽约大学登录', Password: '密码',
  "Verify it's you": '验证身份', '✓ Approve': '✓ 批准', '✕ Deny': '✕ 拒绝', 'Login request: NYU Albert': '登录请求：NYU Albert',
  'Your enrollment appointment is OPEN. Go go go.': '选课开始了，快抢课！', 'Select all': '全选', Enroll: '选课', "I'm done": '完成',
  '✅ Enrolled': '✅ 已选上', '🕒 Waitlisted': '🕒 候补中', '2. Confirm classes': '2. 确认课程',
  'Click Finish Enrolling to process your request for the classes listed below.': '点击“完成选课”提交以下课程申请。',
  Previous: '上一步', 'Finish Enrolling': '完成选课', 'Processing… Do not refresh. Do not breathe.': '正在处理……别刷新，屏住呼吸。',
  '⚠️ Albert is experiencing high traffic. Please try again.': '⚠️ Albert 系统繁忙，请重试。', '3. View results': '3. 查看结果',
  'Join waitlist': '加入候补名单', 'Back to Shopping Cart': '返回购物车', 'See my schedule': '查看课表', 'Log out of Albert': '退出 Albert',
  'Saved to Calendar. Day 1 is Monday.': '已保存到“日历”。第1天是星期一。', 'Your previous schedule is unchanged.': '原课表没有变化。',
  Mon: '周一', Tue: '周二', Wed: '周三', Thu: '周四', Fri: '周五',
  'No time': '不限时间', '+15m': '+15分', '+30m': '+30分', '+1h': '+1小时', 'auto ✓': '自动 ✓',
  '🗓️ Register on Albert (light a candle first)': '🗓️ 在 Albert 上选课（先祈个福）',
  '⏱️ Make it to class on time, for once': '⏱️ 好歹准时上一次课', '🥙 Get halal from Sami': '🥙 去 Sami 那里买清真餐',
  '♟️ Beat a chess hustler': '♟️ 赢一次街头棋局', '🎹 Play a set at the piano': '🎹 弹一组钢琴曲',
  '🥡 Work a lunch rush shift': '🥡 在午餐高峰时段打工', '🐿️ Meet a new squirrel': '🐿️ 认识一只新松鼠', '🎤 Judge the look-alike contest': '🎤 担任撞脸大赛评委',
  'Move:': '移动：', 'Talk:': '交谈：', 'WASD / arrows. Hold': '用 WASD 或方向键。按住', 'to run (uses energy).': '奔跑（消耗体力）。',
  'walk up to someone and press': '走到对方身边，按', 'drag the stick. Tap 🏃 to run (uses energy).': '拖动摇杆。点 🏃 奔跑（消耗体力）。',
  'walk up to someone and tap 💬.': '走到对方身边，点 💬。', '♟️ Chess:': '♟️ 国际象棋：',
  'the hustlers in the southwest corner of the park play for money.': '公园西南角的棋手会和你下赌金棋。',
  '⏱️ Calendar:': '⏱️ 日历：', "race across the Square before the clock hits :00. Dodge tourists and TikTokers. Sami's halal boosts your run.": '整点前穿过广场，避开游客和拍视频的人。吃 Sami 的清真餐能帮你跑得更快。',
  '🗓️ Albert:': '🗓️ Albert：', 'log in at Bobst (or from here) and survive registration day.': '在 Bobst 或手机上登录，完成选课。',
  '🎒 Backpack:': '🎒 背包：', '8 things are hidden around the Square, some behind buildings. Walk over one to grab it.': '广场周围藏着 8 件物品，有些藏在楼后。走近就能捡起来。',
  '🔔 Reminders:': '🔔 提醒事项：', "jot to-dos with an in-game time and your phone pings you when it's due. Suggested tasks check themselves off.": '写下待办事项，设好游戏内的提醒时间。建议任务完成后会自动打勾。',
  "Hangman's Elm acorn": '绞刑榆树的橡果',
  "The oldest tree in the park keeps to its corner.": '公园里最老的树独守一角。',
  "The English elm in the NW corner is ~330 years old, older than the park. The hanging story is probably a myth.": '西北角的英国榆树约有330年树龄，比公园还老。绞刑的故事可能只是传说。',
  "Garibaldi's lost button": '加里波第丢失的纽扣',
  "A general on the east side is missing something.": '东边有位将军掉了件东西。',
  "Garibaldi has stood here since 1888. Legend says he draws his sword whenever an honest student walks by.": '加里波第从1888年起就站在这里。传说每当诚实的学生走过，他就会拔剑。',
  "Soggy MetroCard": '湿透的地铁卡',
  "Somebody dropped their fare where everyone cools off.": '有人把车票掉在大家乘凉的地方了。',
  "The fountain was moved in 2009 to line up perfectly with the Arch. Locals still argue about it.": '2009年，喷泉被移到与拱门对齐的位置。当地人至今还在争论这件事。',
  "Arch stairwell key": '拱门楼梯间钥匙',
  "Look beyond the Arch, on the Fifth Avenue side.": '去拱门另一边的第五大道找找。',
  "There is a staircase inside the east leg of the Arch. In 1917 artists climbed it and declared the Village a free republic.": '拱门东侧的柱子里藏着楼梯。1917年，艺术家们爬上去，宣布格林尼治村成为自由共和国。',
  "Runaway pawn": '逃跑的兵',
  "A hustler is one piece short of a set.": '有位棋手少了一枚棋子。',
  "The southwest corner chess tables have hosted speed games for decades, rain or shine.": '几十年来，无论晴雨，西南角的棋桌上都有人下快棋。',
  "Bobst bookmark": '博布斯特图书馆书签',
  "Twelve stories of books cast a long shadow. Check behind it.": '十二层楼的书投下长长的影子。去楼后看看。',
  "Bobst holds 3+ million volumes. The atrium screens were added after students kept leaning over the rails.": '博布斯特图书馆藏书超过300万册。学生们总爱探身越过栏杆，后来中庭便加装了防护网。',
  "Judson bell rope": '贾德森教堂钟绳',
  "A church on the south side hides its back door well.": '南边的一座教堂把后门藏得很好。',
  "Judson Memorial Church (1893) was designed by Stanford White, the same architect as the Arch.": '贾德森纪念教堂建于1893年，和华盛顿广场拱门一样出自斯坦福·怀特之手。',
  "Potter's field bone": '公墓里的骨头',
  "Nobody walks on the grass… except the people buried under it.": '没人踏上草坪……除了埋在下面的人。',
  "Before it was a park, this was a potter’s field. An estimated 20,000 people are still buried beneath it.": '这里曾是公共墓地，后来才成了公园。据估计，地下仍埋着两万人。',
  'Five famous NYC spots. Tourists always have a list. Ask the dad by the Arch.': '纽约五大景点。游客总有一张清单，去问问拱门旁的那位爸爸吧。',
  'Somewhere famous. Who’d have a list?': '某个著名景点。谁会有清单呢？', 'At the piano': '钢琴演奏', 'Map & artwork': '地图与美术',
  'Pixel art generated with Nano Banana.': '像素画由 Nano Banana 生成。', 'Fan-made and unaffiliated with NYU.': '粉丝作品，与纽约大学无隶属关系。',
  '💵 Wallet': '💵 钱包', '♟️ Chess corner': '♟️ 国际象棋角', '⏱️ Calendar': '⏱️ 日历', '🥙 Lunch Rush': '🥙 午餐高峰',
  '🎹 Jazz Hands': '🎹 爵士钢琴', '🎤 Look-alike judging': '🎤 撞脸大赛评审', '🐿️ Squirrel Dex': '🐿️ 松鼠图鉴', '🎟️ Invitations': '🎟️ 邀请函',
  '🤝 Friends': '🤝 好友', 'Keep playing to unlock events.': '继续游戏以解锁活动。', 'Go say hi to people': '去和大家打个招呼吧',
  'No classes made yet': '还没上过课', 'Register in Albert for a weekly schedule.': '在 Albert 选课后查看每周课表。',
  'No grade yet': '暂无成绩', 'Find Mom’s lullaby': '找回妈妈的摇篮曲',
  'First night at Goddard Hall': '在 Goddard 宿舍的第一晚', 'Open cream trunk': '打开米色大箱子', 'Goddard Hall　·　11:47 PM': 'Goddard 宿舍 · 晚上11:47',
  'One last suitcase. The ribbon’s caught in the zipper.': '最后一个箱子了。丝带卡在拉链里了。', 'Untie the red ribbon': '解开红丝带',
  'There. You get the window side.': '好啦，靠窗的位置就给你了。', 'Turn off the lamp': '关灯', 'Faded print': '褪色的照片',
  'Somewhere in the dark': '黑暗中', 'Something slips out of the front pocket.': '有什么东西从前面的口袋里滑了出来。',
  'Pick up the photograph': '捡起照片', 'Mom really packed this?': '妈妈竟然把这个也装进来了？', 'Turn it over': '翻到背面',
  '我们的小宝贝，一周岁快乐。\nHappy first birthday, our little treasure.': '我们的小宝贝，一周岁快乐。', 'Mom hums the lullaby she used to sing me.': '妈妈哼起了小时候常唱给我听的摇篮曲。',
  '宝宝，长大了想做什么呀？  What do you want to be when you grow up, sweetheart?': '宝宝，长大了想做什么呀？', 'Look around': '看看周围',
  Grandpa: '爷爷', 'Let her pick. You’re all pointing!': '让她自己挑，你们就别指来指去了！', '抓周　·　Zhuā zhōu': '抓周',
  'Calligraphy brush': '毛笔', Abacus: '算盘', Book: '书', Microphone: '麦克风', Stethoscope: '听诊器', 'Gold ingot': '金元宝', Camera: '相机',
  'Reach for it': '伸手去拿', 'Look what she picked! Quick, everyone in the picture!': '快看她抓到了什么！大家快过来合影！',
  'Wake up': '醒来', 'Goddard Hall　·　8:00 AM': 'Goddard 宿舍 · 早上8:00', 'There it is in my hand. Where should I keep the photograph?': '照片还在我手里。放在哪里好呢？',
  'In my wallet': '放进钱包', 'In my suitcase': '放进行李箱', Skip: '跳过', 'Lift shade': '拉起窗帘', 'Day 2  ·  Washington Square': '第2天 · 华盛顿广场',
  'Wow. I actually survived my first day at NYU.': '哇，我居然熬过了在纽约大学的第一天。', 'I wonder what day two has in store for me…': '不知道第二天会遇到什么……',
  'Yesterday I got lost down there. From up here, I can see how all the paths fit together.': '昨天我还在下面迷路呢。从这里看，哪条路通向哪里都一清二楚。',
  'Get ready': '准备出门', 'Get up': '起床', 'View today’s schedule': '查看今天的日程', 'Keep looking': '继续看', 'Head outside': '出门', 'Morning at Goddard Hall': 'Goddard 宿舍的清晨',
  '📺 Trains': '📺 列车', '🚪 Exit': '🚪 出站', '🎫 No card': '🎫 无卡', 'Exit to Washington Sq': '返回华盛顿广场',
  'Use MetroCard machine': '使用地铁卡售卡机', 'Pick up card off the floor': '捡起地上的卡', 'Swipe MetroCard / Tap OMNY': '刷地铁卡或感应支付',
  'Arrivals board / call a train': '查看到站信息或呼叫列车', 'Talk to local commuter': '和本地乘客交谈',
  '🎯 Get to DUMBO · Board the right train': '🎯 前往 DUMBO · 搭乘正确的列车', '🚇 W 4 St · Get through the turnstile': '🚇 西四街站 · 通过闸机',
  'My first subway ride to Brooklyn. What’s up those stairs?': '第一次坐地铁来布鲁克林。楼梯上面有什么呢？',
  'I’ve seen this view on postcards. Now I get to take my own picture.': '我在明信片上见过这里。现在可以自己拍一张了。',
  'Return to W 4 St': '返回西四街站', 'Brooklyn · DUMBO': '布鲁克林 · DUMBO',
  'Loading the park…': '正在加载公园…', 'Loading Classic…': '正在加载经典视角…',
  'Loading 2.5D…': '正在加载 2.5D…', 'Continue in Classic': '使用经典视角继续',
  'Washington Square Park': '华盛顿广场公园', 'Survive the Square': '华盛顿广场生存记',
  "It's orientation week. You just got to NYU.": '迎新周开始了，你刚来到纽约大学。',
  'The park is the middle of everything.': '校园生活从这座公园开始。',
  'Jess (orientation leader)': 'Jess（迎新组长）',
  'First stop, the NYU ID desk at Kimmel. Tap the gold star to find it.': '第一站，去 Kimmel 办学生证。点金色星星就能找到办证处。',
  'Your save couldn’t load. The original is protected. Progress in this session is temporary.': '存档加载失败，已保留原存档。本次游戏进度仅临时有效。',
  'Walk into the park →': '走进公园 →',
  'Hey! You must be new. Welcome to NYU! 💜': '嗨！你是新生吧？欢迎来到纽约大学！💜',
  "Here's your Welcome Week checklist. It's on your phone now.": '这是你的迎新周任务清单，已经发到你手机上了。',
  "You're all done for today! Go explore. 💜": '今天的任务都完成啦！四处逛逛吧。💜',
  'Visit the NYU ID desk': '去学生证办理处', 'Welcome to NYU! Look at the camera... and smile. 📸': '欢迎来到纽约大学！看镜头……笑一个！📸',
  "Here's your NYU ID. Sami’s cart is just across the street if you’re hungry.": '这是你的学生证。要是饿了，Sami 的餐车就在街对面。',
  "You've got your ID. Don't lose it: replacements are $25 and a very long line.": '你的学生证已经领过了。可别弄丢了，补办要花 25 美元，还得排长队。',
  '🪪 Got your NYU ID': '🪪 已领取纽约大学学生证', 'Welcome to Goddard! NYU ID? ...Perfect. Room 4B. Your roommate Noor took the teal bed. The purple one is yours.': '欢迎入住 Goddard！请出示学生证……好，房间是 4B。室友努尔选了蓝绿色的床。紫色的是你的。',
  '🧳 Room 4B · Enter Goddard again to go home.': '🧳 4B 室 · 再次进入 Goddard 宿舍就能回家。',
  'My roommate’s already asleep. Call it a day?': '室友已经睡了。今天就到这儿吧？', 'Yeah, I’m calling it.': '好，今天就到这儿。', 'Not yet.': '再等等。', Sleep: '睡觉',
  'Stay up': '先不睡', 'Wait until…': '等到…', 'Stay here': '留在这里', '☀️ Noon': '☀️ 中午', '🌇 Sunset': '🌇 日落', '🌙 Night': '🌙 夜晚',
  Earned: '收入', Spent: '支出', Wallet: '钱包', Classes: '课程', 'New contacts': '新增联系人', Photos: '照片',
  'The Piano Guy': '钢琴哥', 'Piano Guy': '钢琴哥', 'Leave a dollar in the jar?': '往罐子里放一美元吗？',
  '♪ Looking for Piano 101? Pless Hall, east side. Tell Ivory I sent you.': '♪ 在找钢琴入门课？去东边的 Pless 楼。告诉 Ivory 是我介绍你来的。',
  '♪ Steinhardt is that way. Gershwin is this way. Order matters.': '♪ Steinhardt 在那边，格什温在这边。顺序可别搞反了。',
  '♪ Got Ivory’s blessing? Pull up a seat. Let’s try Rhapsody.': '♪ Ivory 点头了？来坐吧，试试《蓝色狂想曲》。',
  "♪ ...Take requests? Sure. As long as it's Clair de Lune or the Interstellar theme. That's what everyone asks for anyway.": '♪ ……能点歌吗？当然，只要是《月光》或《星际穿越》主题曲就行。反正大家都点这两首。',
  '♪ I rolled this piano here myself. Every day. Uphill both ways. There are no hills in Manhattan, but still.': '♪ 我每天都亲自把钢琴推来，来回都是上坡。虽然曼哈顿根本没坡，但还是很累。',
  '♪ Tips go in the jar. Feelings go in the music.': '♪ 小费放进罐子里，感情放进音乐里。',
  'That was lovely. Here you go.': '弹得真好，给你。', 'I’m just listening, thanks.': '我听听就好，谢谢。', 'Mind if I play something?': '我能弹一首吗？',
  '♪ Back for more? Bench is warm.': '♪ 又来啦？琴凳还热着呢。', '♪ ...You know what? Yes. But no Clair de Lune. Pick a tune off my setlist.': '♪ ……行啊。不过别弹《月光》，从我的曲目里挑一首吧。',
  '♪ For you, a little extra rubato.': '♪ 为你多加一点自由节奏。', 'I’m out of singles. Next time.': '没零钱了，下次吧。',
  Classic: '经典', 'Park view': '公园视角', 'Illustrated park': '插画视角', 'Fixed-angle 3D park': '固定视角的三维公园',
  'Back to park': '返回公园', 'Zoom in': '放大', 'Zoom out': '缩小', 'Pause (Esc)': '暂停 (Esc)',
  'Map and travel (M)': '地图与出行 (M)', 'Open phone (P)': '打开手机 (P)', 'Close phone': '关闭手机',
  Map: '地图', Phone: '手机', 'move · hold': '移动 · 按住', 'run ·': '奔跑 ·', 'talk ·': '交谈 ·',
  'phone ·': '手机 ·', map: '地图', 'Drag the stick to move · tap 💬 to talk': '拖动摇杆移动 · 点 💬 交谈',
  RUNNING: '奔跑中', 'RUN OFF': '步行中', 'Sit on bench': '坐下', 'Stand up': '站起来',
  '⏳ Wait': '⏳ 等待', '⏳ Wait (T)': '⏳ 等待 (T)', 'Continue ▸': '继续 ▸', '✕ Quit': '✕ 退出',
  'Tap again to quit': '再点一次退出', 'Press Esc again to quit': '再按一次 Esc 退出',
  'Taking a breather': '休息一下', PAUSED: '已暂停', Resume: '继续游戏', Controls: '操作说明',
  Settings: '设置', '‹ Back': '‹ 返回', Back: '返回', Cancel: '取消', 'Redo day': '重玩当天',
  'No MetroCard': '无地铁卡', 'Tap outside to resume.': '点空白处继续游戏。', 'Press Esc to resume.': '按 Esc 继续游戏。',
  'Text speed': '文字速度', 'How fast dialogue types out': '对话文字显示速度', Slow: '慢', Normal: '正常',
  Instant: '立即显示', 'Park music': '公园音乐', 'Play the Washington Square soundtrack': '播放华盛顿广场背景音乐',
  'Name tags': '姓名标签', 'Labels above NPCs': '在角色头顶显示姓名', 'Control hints': '操作提示',
  'Show the controls reminder in the corner': '在屏幕角落显示操作提示', 'Reduce flashing': '减少闪烁',
  'Softer screen flashes (late, caught, etc.)': '减弱迟到、被抓等场景的闪光效果', 'Camera zoom': '镜头缩放',
  'Pull back up to 30%. Open the map for the big picture': '最多可拉远 30%。打开地图查看全景。',
  On: '开', Off: '关', Reset: '重置', 'Reset save': '重置存档', 'Erase money, friendships, records and settings': '清除金钱、好友关系、记录和设置',
  'Reset save data': '重置存档', 'Erase all progress? This reloads the game.': '确定清除所有进度吗？游戏将重新加载。', 'Erase progress': '清除进度',
  Touch: '触屏', Keyboard: '键盘', 'WASD / Arrows': 'WASD / 方向键', 'Shift (hold)': '按住 Shift', 'E / Space': 'E / 空格',
  'Run (uses energy)': '奔跑（消耗体力）', 'Talk, interact, advance dialogue': '交谈、互动、继续对话',
  'Pick a dialogue choice': '选择回答', 'Phone (Albert, Calendar, To-do)': '手机（Albert、日历、待办事项）',
  'Map overview': '查看地图', '+ / − / wheel': '+ / − / 滚轮', Zoom: '缩放',
  'Pause / resume · quit a mini-game (press twice mid-round)': '暂停或继续 · 退出小游戏（游戏中按两次）',
  'Left joystick': '左侧摇杆', '🏃 button (tap)': '点 🏃', 'Run on / off (uses energy)': '切换奔跑（消耗体力）',
  '💬 button': '点 💬', 'Talk / interact': '交谈或互动', 'Tap dialogue': '点对话框', 'Advance text': '继续对话',
  'Phone button': '手机按钮', 'Albert, Calendar, To-do': 'Albert、日历、待办事项', '⏸ button': '暂停按钮',
  'Pause / resume': '暂停或继续', '✕ Quit (in mini-games)': '✕ 退出（小游戏）', 'Leave; tap twice mid-round': '离开，游戏中需点两次',
  "Tip: Sami's halal refills your stamina faster for a bit. Stairs at Silver are faster than the elevator, if Reggie trusts you.": '提示：吃 Sami 的清真餐能暂时加快体力恢复。如果 Reggie 信任你，在 Silver 走楼梯比坐电梯快。',
  'To-do': '待办事项', 'Calendar': '日历', 'Map & Bike': '地图与骑行', Reminders: '提醒事项',
  Messages: '信息', 'New York': '纽约', 'Unread messages': '未读信息', Polaroids: '拍立得', Backpack: '背包', 'Open backpack (B)': '打开背包 (B)', 'Close backpack': '关闭背包',
  '🎒 Find all eight park items': '🎒 找齐公园里的八件物品',
  'Park notebook': '公园笔记本', 'Next clue ›': '下一条线索 ›', 'Next items': '下一页物品', 'Previous items': '上一页物品',
  'NYU ID': '学生证', 'Your student ID from Kimmel.': '在 Kimmel 领取的学生证。',
  'Photo prints': '冲印的照片', 'Bring the prints to June under the Arch.': '把照片带到拱门下交给 June。',
  'Messages, reminders and your class schedule.': '短信、提醒和课程表。',
  '🎒 Return to Ari': '🎒 交还给 Ari', 'Return item to Ari': '把物品还给 Ari',
  'Return this to Ari southeast of the fountain. Follow the purple arrow.': '沿紫色箭头走，把物品还给喷泉东南边的 Ari。',
  'Wait, did you catch that squirrel?': '等等，你抓到那只松鼠了吗？', 'From your backpack': '从背包里拿出',
  'I’ll be right back.': '我马上回来。', 'Did you get it back?': '找回来了吗？', 'That squirrel again!': '又是那只松鼠！', 'Walk over an item to pick it up.': '走近物品即可捡起。',
  Clue: '线索', 'Clue · hard': '线索 · 困难', '🏅 Park Archivist': '🏅 公园档案员', Stats: '统计', 'How to play': '玩法说明',
  Credits: '制作人员', '🔔 Up next': '🔔 接下来', '妈妈 · Call home': '妈妈 · 给家里打电话', '‹ Messages': '‹ 信息',
  'Park music on': '公园音乐已开启', 'Park music off': '公园音乐已关闭',
  'Progress is saved in this browser automatically.': '进度会自动保存在此浏览器中。',
  'No numbers yet. Talk to people. Some of them will give you theirs.': '还没有联系人。和大家聊聊，说不定能交换号码。', 'No texts yet': '暂无短信',
  'Reminder time': '提醒时间', 'No reminders yet.': '还没有提醒。', Notes: '笔记',
  'New reminder': '新提醒', 'e.g. Return Bobst book': '例如：去 Bobst 还书', Add: '添加', Suggested: '建议',
  'Clear completed': '清除已完成事项', 'Delete reminder': '删除提醒', 'Mark done': '标为已完成', 'Mark not done': '标为未完成',
  'Nothing to do. Suspicious. Add something, or pick a suggestion below.': '居然没事做？添加一条提醒，或从下面选一条吧。',
  'These tick themselves off when you do them.': '完成后会自动打勾。',
  'Washington Square': '华盛顿广场', 'Tap a place to see how long it takes': '点地点查看所需时间', '✕ Close': '✕ 关闭',
  '🗽 NYC': '🗽 纽约', 'New York City': '纽约市', '← Washington Square': '← 华盛顿广场', 'you are here': '你在这里',
  'More of the city is on the way. Tap a pin.': '更多区域即将开放。点选地图标记。', You: '你', Walk: '步行', Run: '奔跑',
  Free: '免费', 'Free, faster': '免费，更快', Fastest: '最快', 'Back to map': '返回地图',
  "Sami's cart": 'Sami 的餐车', 'Chess corner': '国际象棋角', 'Fountain · Piano': '喷泉 · 钢琴', 'Arch · Look-alikes': '拱门 · 撞脸大赛',
  'W 4 St station': '西四街站', 'Arch photo spot': '拱门拍照点', 'Goddard Hall': 'Goddard 宿舍', 'NYU ID desk': '学生证办理处',
  'Moving in': '入住', 'Finding your place': '融入校园', 'Beyond the Square': '广场之外', 'Welcome Week': '迎新周', 'After the call': '通话之后',
  '★  MAIN STORY': '★  主线任务', '♪  OPTIONAL · TODAY': '♪  今日支线', 'Show on map →': '在地图上查看 →',
  'Side quests · optional': '支线任务 · 可选', 'Meet people around the Square to discover more.': '认识广场上的人，发现更多任务。',
  'Get your NYU ID': '领取纽约大学学生证', 'Eat your first lunch': '吃第一顿午饭', 'Register on Albert': '在 Albert 上选课',
  'Move into Goddard Hall': '入住 Goddard 宿舍', 'Sleep at Goddard Hall': '回 Goddard 宿舍睡觉', 'Attend your first class': '上第一堂课',
  'Ride to Brooklyn': '乘地铁去布鲁克林', 'Photograph the bridge': '拍摄曼哈顿大桥',
  'Kimmel · NYU ID desk': 'Kimmel · 学生证办理处', 'Sami’s cart · south side of the park': 'Sami 的餐车 · 公园南侧',
  'Bobst · enroll in at least one course': 'Bobst · 至少选一门课', 'Goddard Hall · front desk': 'Goddard 宿舍 · 前台',
  'Silver · meet Reggie at the entrance': 'Silver · 在入口找 Reggie', 'W 4 St station · Downtown F to York St': '西四街站 · 搭乘南行 F 线到约克街',
  'DUMBO · return via W 4 St for the shot': 'DUMBO · 从西四街站返回拍照',
  'Meet June at the piano': '在钢琴旁和 June 见面', 'Scout a spot with June': '和 June 一起选场地',
  'Write the first four notes': '写下前四个音符', 'Find a rhythm at chess corner': '在国际象棋角寻找节奏',
  'Make a poster at Bobst': '去 Bobst 制作海报', 'Meet the crew at Sami’s': '在 Sami 的餐车旁集合',
  'Send an invitation home': '给家里发邀请函', 'Play the Welcome Week concert': '参加迎新周音乐会演出',
  'Landing at JFK': '抵达肯尼迪机场', 'International arrivals': '国际到达', 'Sound off': '声音已关闭', 'Sound on': '声音已开启',
  'Continue to arrivals': '前往到达大厅', Captain: '机长', 'Welcome to New York.': '欢迎来到纽约。',
  'Seat belt sign off': '安全带指示灯已熄灭', 'Flight attendant': '乘务员', 'Enjoy New York, miss!': '祝你在纽约玩得开心！', 'Thank you!': '谢谢！',
  'Have you landed?': '到了吗？', now: '刚刚', 'Open phone': '打开手机', 'Family chat': '家庭群聊',
  '妈妈 · Mom': '妈妈', '爸爸 · Dad': '爸爸', Mom: '妈妈', Dad: '爸爸', '宝贝，到了吗？\nHoney, have you landed?': '宝贝，到了吗？',
  'The driver is already waiting for you.': '司机已经在等你了。', 'Remember to send us a picture!': '记得给我们发张照片！',
  'Just landed! Everything went smoothly ❤️': '刚落地！一切顺利 ❤️', 'Good. Now I can finally go to sleep!': '那就好。我终于可以放心睡觉了！',
  'I’m so tired. I barely slept.': '好累啊，我都没怎么睡。', 'Sleep in the car. I’ll tell the driver to keep it quiet.': '在车上睡会儿吧，我跟司机说一声，让他安静点。',
  'New York is so pretty!!!': '纽约好美啊！！！', 'I want to see it through your eyes. Send lots of pictures!': '我也想看看你眼里的纽约，多发点照片！',
  'I tied red ribbons around all three handles. Don’t forget your luggage!': '三个箱子的提手上我都系了红丝带。别忘了拿行李！',
  'Take your time. There’s no rush.': '慢慢来，不着急。', 'Collect my luggage  →': '去取行李 →',
  'Baggage claim  ↘': '行李提取 ↘', 'Boarding pass': '登机牌', 'Find my flight →': '查找我的航班 →',
  'Flight': '航班', 'From': '出发地', 'Carousel': '转盘', 'Suite': '座位', 'Cabin': '舱位',
  'First class': '头等舱', 'Passenger': '乘客', 'Shanghai': '上海', 'Seoul': '首尔',
  'Baggage claim board': '行李提取信息屏',
  'Airport staff': '机场工作人员', 'Down the escalator. Match your flight number to the baggage claim board.': '乘扶梯下楼，在行李提取信息屏上查找你的航班号。',
  Traveler: '旅客', 'My first time in New York, too. I’ve already taken fifty pictures.': '我也是第一次来纽约，已经拍了五十张照片了。',
  Coffee: '咖啡', 'Duty Free': '免税店', 'Baggage service': '行李服务', 'NYU student with coffees': '拿着咖啡的纽约大学学生',
  'The barista slides two iced coffees across the counter.': '咖啡师从柜台那头推来两杯冰咖啡。',
  'Mom would have bought another suitcase here.': '要是妈妈在，肯定又要在这儿买个箱子了。', 'Oversized luggage? Check behind the counter.': '找大件行李？去柜台后面看看。',
  'NYU student': '纽约大学学生', Student: '学生', 'Could you hold one of these? They’re asking for the number on the back.': '能帮我拿一杯吗？他们要看背面的号码。',
  'Take a coffee': '接过咖啡', 'Keep walking': '继续走', '“Seven, four, one…” The clerk points behind the counter. A cello case, lying flat.': '“七、四、一……”工作人员指向柜台后面，那里平放着一个大提琴盒。',
  'There it is!': '在那儿！', 'Oh, thank God. I’ve got an audition on Thursday.': '谢天谢地！我周四还要试演呢。', 'You go to NYU?': '你也在纽约大学上学？',
  'Starting today. You too?': '今天刚入学。你也是？', 'Exchange numbers': '交换号码', 'June · NYU saved. I hand her coffee back.': '已保存联系人 June · NYU。我把咖啡还给她。',
  'I’ll wait here while you find your bags.': '你去取行李吧，我在这儿等你。', 'That’s a different flight. Let me check the number again.': '这是别的航班。我再核对一下航班号。',
  '‹ Hall': '‹ 大厅', 'Next bags →': '下一批行李 →',
  'One down! Match the other two tags.': '拿到一个！再核对另外两张行李牌。', 'Why did I pack this much?': '我怎么带了这么多东西？', 'Okay. I think that’s everything.': '好了，应该都拿齐了。',
  'Oops. Definitely not mine.': '哎呀，这肯定不是我的。', 'Wait… are you moving here permanently?': '等等……你要在这儿定居吗？',
  'My mom said I should pack light.': '我妈还让我轻装出行呢。', 'Reply →': '回复 →', 'Pack trolley →': '装上推车 →',
  'One trolley, seven things': '一辆推车，七件行李', 'Hang handbag': '挂上手提包', '↻ Rotate': '↻ 旋转', 'Take off': '取下',
  'Push trolley →': '推车出发 →', 'Ask the student': '请同学帮忙', 'Hire a porter': '雇搬运工', 'Keep packing': '继续装车',
  'The student with the cello': '带大提琴的同学', '“My turn to hold something.”': '“这回轮到我帮你拿东西了。”',
  '“I’m June. NYU too? I can take the bag with the bear.”': '“我叫 June。你也是纽约大学的？我可以帮你拿那个带小熊的袋子。”',
  'Hand her the bag': '把袋子递给她', 'June has the shopping bag.': 'June 帮你拿了购物袋。', 'A second trolley': '再加一辆推车',
  'Silver suitcase': '银色行李箱', 'Cream trunk': '米色大箱子', 'Pink suitcase': '粉色行李箱', 'Carry-on': '登机箱', Handbag: '手提包',
  'Shopping bag': '购物袋', 'Fragile gift': '易碎礼物', 'Drag it or tap a column.': '拖动行李或点选一列。',
  'Tap the hook or a column.': '点挂钩或选一列。', 'Handbag on hook':'挂钩上的手提包', 'Take it off or tap a column.':'取下手提包或点选一列。',
  'Keep heavy cases off the gift.': '别让重箱子压到礼物。', 'Ready to cross the seam?': '准备好推过地缝了吗？',
  'Too tall here. Try turning the bag or shifting it over.': '这里太高了。试试旋转或挪动行李。',
  'No room to turn here. Take it off first.': '这里转不开，先取下来。', 'Not enough cash. June can help for free.': '现金不够。June 可以免费帮忙。',
  'There’s still luggage on the floor.': '地上还有行李。', 'All seven made it across!': '七件行李都顺利过去了！',
  'Passenger pickup　↗': '接机区 ↗', Arrivals: '到达大厅', 'Follow the pickup sign. Dad booked a car for Lin.': '跟着接机指示牌走。爸爸用 Lin 这个名字约了车。',
  Driver: '司机', 'I’m waiting for the Tian family.': '我在等田先生一家。', 'Park is the name, not the destination!': 'Park 是姓，不是说要去公园！',
  'Welcome to New York! Your father arranged everything. Let me get those for you.': '欢迎来到纽约！你爸爸都安排好了。行李我来拿吧。',
  'Thank you so much!': '太谢谢您了！', 'Is it a long drive to NYU?': '开到纽约大学要很久吗？', 'Can we stop for coffee first?': '可以先去买杯咖啡吗？',
  'Pickup · Terminal 4': '4 号航站楼 · 接机区', 'Dad said to look for LIN.': '爸爸让我找写着 LIN 的牌子。', 'Get in →': '上车 →',
  'Of course. Your father said whatever you need.': '当然，你爸爸说尽量满足你的需要。', 'About an hour. You’ll see the skyline from Queens.': '大约一小时。从皇后区就能看到曼哈顿的天际线。',
  'You’re very welcome. Watch your step.': '不客气。小心脚下。', 'Washington Square Park?': '去华盛顿广场公园？', 'Yes, please.': '对，麻烦您了。',
  'Skip drive': '跳过车程', 'Manhattan　↗': '曼哈顿 ↗', 'Washington Square　↗': '华盛顿广场 ↗', 'I’m really here.': '我真的到纽约了。',
  '爸爸 · Dad　 New message': '爸爸 · 新消息', 'I transferred your living expenses. Let me know if you need more.': '生活费转给你了，不够再跟我说。',
  Bank: '银行', 'Deposit received · +$20,000.00': '转账到账 · +$20,000.00', 'Thank you, Dad ❤️': '谢谢爸爸 ❤️', 'That’s way too much!': '这也太多了吧！',
  'I’ll try to spend responsibly.': '我会省着花的。', 'Just enjoy your time there. We’re proud of you.': '好好享受大学生活。我们为你骄傲。',
  'Back to the window': '继续看窗外', 'DAY 1　·　A NEW BEGINNING': '第 1 天 · 新的开始', 'Find the ID desk at Kimmel →': '去 Kimmel 找学生证办理处 →',
  'Driver　·　“Have a wonderful first day.”': '司机 · “祝你开学第一天过得愉快。”', '妈妈　到了记得给妈妈打电话。❤️  Call me when you get there.': '妈妈　到了记得给妈妈打电话。❤️',
};

// Match the values interpolated by the game, then translate each captured
// value separately (for example a dish, its price, and the remaining wallet).
const patterns = Object.entries(templates).map(([source, translation]) => {
  const parts = source.split(/\{\d+\}/);
  const escaped = parts.map(part => part.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  return {
    anchor: parts.reduce((a, b) => a.length > b.length ? a : b),
    match: new RegExp('^' + escaped.join('(.*?)') + '$', 's'),
    translation,
  };
}).sort((a, b) => b.anchor.length - a.anchor.length);

function compound(s: string): string | undefined {
  for (const { anchor, match, translation } of patterns) {
    if (!s.includes(anchor)) continue;
    const values = match.exec(s);
    if (values) return translation.replace(/\{(\d+)\}/g, (_, index) => chinese(values[Number(index) + 1]));
  }
  if (/^\d+s$/.test(s)) return s.slice(0, -1) + '秒';
  if (/^\d+:\d+(AM|PM)$/.test(s)) return (s.endsWith('AM') ? '上午' : '下午') + s.slice(0, -2);
  if (/^Play [A-G]′$/.test(s)) return '弹奏 ' + s.slice(-2);
  if (s.startsWith('Build ')) {
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    return '版本 ' + s.slice(6).replace(/([A-Z][a-z]{2}) (\d+)$/, (raw, month, day) =>
      months.includes(month) ? (months.indexOf(month) + 1) + '月' + day + '日' : raw);
  }
  // Fragments composed by different games share units and labels.
  if (/^([+-]?\d+) ms$/.test(s)) return s.replace(' ms', '毫秒');
  if (/^⏱ \d+s$/.test(s)) return s.slice(0, -1) + '秒';
  if (/^\d+:\d+ left$/.test(s)) return '剩余 ' + s.slice(0, -5);
  if (/^([A-Z]+-U[A-Z] \S+) /.test(s)) return s.replace(/^([A-Z]+-U[A-Z] \S+) (.+)$/, (_, code, title) => code + ' ' + phrase(title));
  if (/^[MTWRF]+ \d+:\d+[ap]m/.test(s)) {
    const days: Record<string, string> = { M: '一', T: '二', W: '三', R: '四', F: '五' };
    return s.replace(/^[MTWRF]+/, d => '周' + [...d].map(c => days[c]).join('、'))
      .replace(/(\d+:\d+)(am|pm)/g, (_, time, period) => (period === 'am' ? '上午' : '下午') + time);
  }
  if (s.includes('\n')) return s.split('\n').map(chinese).join('\n');
  if (/^\d+\. /.test(s)) return s.replace(/^(\d+\. )(.+)$/, (_, n, line) => n + phrase(line));
  if (/^Baggage claim +· +0[345]$/.test(s)) return '行李提取 · '+s.slice(-2);
  if (/^Prof\. /.test(s)) return s.slice(6) + '教授';
  if (/^(Mon|Tue|Wed|Thu|Fri) [!\d]$/.test(s)) return phrase(s.slice(0, 3)) + s.slice(3);
  if (/^\d+(?:\.\d+)? (?:sec|min)$/.test(s)) return s.replace(' sec', '秒').replace(' min', '分钟').replace(' ms', '毫秒');
  if (/^\d+(:\d+)?s? left$/.test(s)) return '剩余' + s.replace(/s? left$/, '秒');
  if (/^\d+:\d+:\d+ AM$/.test(s)) return '上午' + s.slice(0, -3);
  if (/^\d+:\d+ (AM|PM)$/.test(s)) return (s.endsWith('AM') ? '上午' : '下午') + s.slice(0, -3);
  if (/^\d+ (?:classes|class)$/.test(s)) return s.split(' ')[0] + '门课';
  if (/^\d+ credits$/.test(s)) return s.split(' ')[0] + '学分';
  if (/^\d+ min\/week$/.test(s)) return '每周' + s.split(' ')[0] + '分钟';
  if (/^\d+ min to register$/.test(s)) return '选课用时' + s.split(' ')[0] + '分钟';
  if (/^(?:Mon|Tue|Wed|Thu|Fri)(?: \/ (?:Mon|Tue|Wed|Thu|Fri))+$/.test(s)) return s.split(' / ').map(phrase).join('、');
  if (/^\d+:\d\d[ap]m(?:–\d+:\d\d[ap]m)?$/.test(s)) {
    return s.replace(/(\d+:\d\d)(am|pm)/g, (_, time, period) => (period === 'am' ? '上午' : '下午') + time);
  }
  if (s.includes(' ↔ ')) return s.split(' ↔ ').map(phrase).join(' ↔ ');
  if (/^Play [A-G]$/.test(s)) return '弹奏 ' + s.slice(-1);
  if (/^(?:Checkmate!|Checkmated|You resigned|Your flag|Their flag)/.test(s) && / [−+]\$/.test(s)) {
    return s.replace(/^(.+)( [−+]\$[\d.,]+)$/, (_, result, money) => phrase(result) + money);
  }
  if (s.startsWith('✨ New! ')) return '✨ 新发现！' + phrase(s.slice(7));
  if (s.startsWith('Perfect! ')) return '完美！' + phrase(s.slice(9));
  if (s.startsWith('⚠️ ')) return '⚠️ ' + phrase(s.slice(3));
  if (s.startsWith('🛒 ')) return '🛒 ' + phrase(s.slice(3));
  if (s.startsWith('“I’m June. I saw you at JFK!” ')) return '“我是 June，在肯尼迪机场见过你！”' + phrase(s.slice(s.indexOf('”') + 2));
  for (const tail of [' Play along if you like.', ' Grandma is waving at the phone with both hands.', ' You save the recording for Dad, tuning and all.', ' (looking good)', ' (pray)']) {
    if (s.endsWith(tail)) return phrase(s.slice(0, -tail.length)) + phrase(tail.trim());
  }
  if (s.includes(' and ') && s.split(' and ').every(part => Object.hasOwn(dialogue, part))) return s.split(' and ').map(phrase).join('和');
}

function phrase(s: string): string {
  if (Object.hasOwn(labels, s)) return labels[s];
  if (s.startsWith('★  ') && s.endsWith('  ›')) return '★  ' + phrase(s.slice(3, -3)) + '  ›';
  if (s.endsWith('  ›')) return phrase(s.slice(0, -3)) + '  ›';
  if (s.startsWith('+ ')) return '+ ' + phrase(s.slice(2));
  if (s.startsWith('[E] ')) return '[E] ' + phrase(s.slice(4));
  if (s.startsWith('✓ ')) return '✓ ' + phrase(s.slice(2));
  if (s.startsWith('Talk to ')) return '和' + phrase(s.slice(8)) + '交谈';
  if (s.startsWith('Enter ')) return '进入 ' + phrase(s.slice(6));
  if (s.startsWith('View ')) return '查看 ' + phrase(s.slice(5));
  const translated = compound(s);
  if (translated !== undefined) return translated;
  const rendered = s.replace(/^Sleep until 8 AM · Day (\d+)$/, '睡到第 $1 天早上 8 点')
    .replace(/^Log in · (\d+) min$/, '登录 · $1 分钟')
    .replace(/^(\d+) open$/, '剩 $1')
    .replace(/^🛒 (\d+) classes? · (\d+) credits$/, '🛒 $1 门课 · $2 学分')
    .replace(/^Push sent to "iPhone \(the cracked one\)"\. (\d+)s…$/, '已向碎屏的 iPhone 发送验证请求。还剩 $1 秒…')
    .replace(/^Your enrollment appointment begins in (\d+)s$/, '距离选课开始还有 $1 秒')
    .replace(/^Score (\d+) · (\d+) credits$/, '得分 $1 · $2 学分')
    .replace(/^Tap credit card for (\$[\d.,]+)\?$/, '用信用卡支付 $1 吗？')
    .replace(/^Wallet after tap: /, '支付后钱包余额：')
    .replace(/^(✓ )?Confirm (\$[\d.,]+)$/, '$1确认支付 $2')
    .replace(/^MetroCard after (\$[\d.,]+) · Wallet (\$[\d.,]+) unchanged$/, '刷卡后地铁卡余额 $1 · 钱包余额仍为 $2')
    .replace(/^Fare: /, '票价：')
    .replace(/^~(\d+) min$/, '约 $1 分钟')
    .replace(/^~(\d+) sec$/, '约 $1 秒')
    .replace(/^Welcome Week album · /, '迎新周相册 · ')
    .replace(/^Clue (\d+)$/, '线索 $1')
    .replace(/^Found (\d+) \/ (\d+)$/, '已找到 $1 / $2')
    .replace(/^Carousel (\d+)$/, '$1 号转盘')
    .replace(/^(.+) slipped at the seam. Brake next time!$/, (_, bag) => phrase(bag)+'在接缝处掉了，下次记得刹车！')
    .replace(/^(.+) slipped off!$/, (_, bag) => phrase(bag)+'滑下来了！')
    .replace(/^(.+) with red ribbon$/, (_, bag) => '系着红丝带的' + phrase(bag))
    .replace(/^Luggage trolley · (\d+) of 3$/, '行李推车 · $1 / 3')
    .replace(/^Redo Day (\d+)(\??)$/, (_, n, q) => '重玩第 ' + n + ' 天' + (q ? '？' : ''))
    .replace(/^Start Day (\d+)$/, '开始第 $1 天')
    .replace(/^Completed · (\d+)$/, '已完成 · $1')
    .replace(/^(\d+) m away · time on the game clock$/, '距离 $1 米 · 按游戏时间计算')
    .replace(/^Porter fee (\$[\d.,]+) · Wallet /, '搬运费 $1 · 钱包 ')
    .replace(/^Pay (\$[\d.,]+)$/, '支付 $1')
    .replace(/^Your clock, wallet \((.+)\), and MetroCard \((.+)\) will reset to their original Day (\d+) values\.$/,
      (_, money, card, day) => '时间、钱包（' + money + '）和地铁卡（' + phrase(card) + '）将恢复到第 ' + day + ' 天开始时的状态。')
    .replace(/^(.*?)(?:Day (\d+) · )(.+)$/, (_, icon, day, rest) => icon + '第' + day + '天 · ' + phrase(rest))
    .replace(/^(\d+:\d+) (AM|PM)/, (_, time, am) => (am === 'AM' ? '上午' : '下午') + time)
    .replace('🎫 No MetroCard', '🎫 无地铁卡');
  if (rendered !== s) return rendered;
  return s.includes(' · ') ? s.split(' · ').map(chinese).join(' · ') : s;
}

export function chinese(text: string) {
  const trimmed = text.trim();
  if (!/[a-z]/i.test(trimmed) && !Object.hasOwn(labels, trimmed)) return text;
  return text.replace(trimmed, () => phrase(trimmed));
}
