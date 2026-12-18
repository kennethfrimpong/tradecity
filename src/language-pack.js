// The first column is the authored English key. Keep proper names, money,
// player content and merchant descriptions out of the translation catalogue.
export const languages={en:'English',es:'Español',fr:'Français',pt:'Português',de:'Deutsch',hi:'हिन्दी',zh:'简体中文'};
const keys=Object.keys(languages);
export function detectLanguage(preferences=[],override=''){
  if(Object.hasOwn(languages,override))return override;
  for(const pref of preferences){
    const code=pref.toLowerCase().split(/[-_]/)[0];
    if(Object.hasOwn(languages,code))return code;
  }
  return 'en';
}
const source=`Compare plans|Comparar planes|Comparer les offres|Comparar planos|Tarife vergleichen|प्लान देखें|比较方案
All # games and rules|Los # juegos y sus reglas|Les # jeux et leurs règles|Todos os # jogos e regras|Alle # Spiele und Regeln|सभी # खेल और नियम|全部 # 款游戏及规则
Shop, host|Compra, invita|Achète, invite|Compre, convide|Einkaufen, einladen|खरीदें, बुलाएँ|逛街、聚会
and play.|y juega.|et joue.|e jogue.|und spielen.|और खेलें।|一起玩。
Virtual shopping|Compras virtuales|Shopping virtuel|Compras virtuais|Virtuelles Shopping|वर्चुअल शॉपिंग|虚拟购物
Real businesses|Negocios reales|Commerces réels|Lojas reais|Echte Geschäfte|असली दुकानें|实体商家
Real stores|Tiendas reales|Vraies boutiques|Lojas reais|Echte Läden|असली दुकानें|真实商店
, friends and|, amigos y|, amis et|, amigos e|, Freunde und|, दोस्त और|、好友和
games|juegos|jeux|jogos|Spiele|खेल|游戏
in one city.|en una ciudad.|dans une ville.|numa cidade.|in einer Stadt.|एक शहर में।|都在一座城。
Play now|Jugar|Jouer|Jogar|Spielen|अभी खेलें|马上玩
Visit shop|Tiendas|Boutiques|Lojas|Shops|दुकानें|逛商店
Join a friend|Unirse|Rejoindre|Entrar|Beitreten|साथ खेलें|加入好友
Welcome back|¡Hola de nuevo!|Bon retour|Que bom te ver|Willkommen zurück|फिर से स्वागत है|欢迎回来
Wardrobe|Armario|Vestiaire|Armário|Garderobe|पोशाक|衣柜
Voice|Voz|Voix|Voz|Sprache|आवाज़|语音
Global|Global|Monde|Global|Global|वैश्विक|全球
New Worlds|Nuevos mundos|Nouveaux mondes|Novos mundos|Neue Welten|नई दुनिया|新世界
Friends|Amigos|Amis|Amigos|Freunde|दोस्त|好友
Pricing & upgrades|Precios y mejoras|Tarifs et offres|Planos e preços|Preise & Upgrades|प्लान और कीमतें|价格与升级
Featured · Nkuto Haven|Destacado · Nkuto Haven|À la une · Nkuto Haven|Destaque · Nkuto Haven|Tipp · Nkuto Haven|खास · Nkuto Haven|推荐 · Nkuto Haven
Step inside Nkuto Haven.|Entra en Nkuto Haven.|Découvre Nkuto Haven.|Entre na Nkuto Haven.|Entdecke Nkuto Haven.|Nkuto Haven आएँ।|走进 Nkuto Haven。
Shea butter, oils & balms · Ships worldwide|Karité, aceites y bálsamos · Envío mundial|Karité, huiles et baumes · Envoi mondial|Karité, óleos e bálsamos · Envio mundial|Sheabutter, Öle & Balsam · Weltweiter Versand|शिया बटर, तेल और बाम · दुनिया भर में डिलीवरी|乳木果油、精油与润唇膏 · 全球配送
Visit showroom|Ver tienda|Voir la boutique|Ver loja|Zum Laden|दुकान देखें|进店看看
Ships worldwide|Envío mundial|Envoi mondial|Envio mundial|Weltweiter Versand|दुनिया भर में डिलीवरी|全球配送
Store spotlight|Tienda destacada|À découvrir|Loja em destaque|Ladentipp|खास दुकान|精选商铺
Dine together|Comer juntos|À table ensemble|Comer juntos|Gemeinsam essen|साथ खाना खाएँ|一起用餐
Featured · Waakye Wura|Destacado · Waakye Wura|À la une · Waakye Wura|Destaque · Waakye Wura|Tipp · Waakye Wura|खास · Waakye Wura|推荐 · Waakye Wura
Share a table for jollof.|Comparte un plato de jollof.|À table autour d’un jollof.|Partilhe um prato de jollof.|Gemeinsam Jollof essen.|साथ बैठकर जोलोफ़ खाएँ।|一起品尝西非香饭。
Waakye & grilled chicken · Demo orders|Waakye y pollo asado · Pedidos de prueba|Waakye et poulet grillé · Commandes test|Waakye e frango grelhado · Pedidos de teste|Waakye und Grillhähnchen · Testbestellungen|वाचे और ग्रिल्ड चिकन · डेमो ऑर्डर|红豆饭和烤鸡 · 模拟订单
Visit kitchen|Ver cocina|Voir la cuisine|Ver cozinha|Zur Küche|रसोई देखें|看看厨房
Host your own city|Crea tu ciudad|Crée ta ville|Crie sua cidade|Deine Stadt|अपना शहर बनाएँ|创建专属城市
From|Desde|Dès|A partir de|Ab|न्यूनतम|起价
Run for your life.|¡Huye!|Sauve ta peau.|Corra pela vida.|Lauf um dein Leben.|जान बचाकर भागें।|快逃！
Games|Juegos|Jeux|Jogos|Spiele|खेल|游戏
Meet at the tables|A la mesa|À la table|À mesa|An die Tische|मेज़ पर मिलें|来玩桌游
Daily challenge|Reto diario|Défi du jour|Desafio diário|Tagesaufgabe|रोज़ की चुनौती|每日挑战
Daily challenge complete|Reto diario completado|Défi du jour réussi|Desafio diário concluído|Tagesaufgabe geschafft|आज की चुनौती पूरी|每日挑战已完成
Finish three different games today.|Termina tres juegos distintos hoy.|Termine trois jeux différents aujourd’hui.|Termine três jogos diferentes hoje.|Schließe heute drei verschiedene Spiele ab.|आज तीन अलग-अलग खेल पूरे करें।|今天完成三种不同的游戏。
Come back tomorrow to keep your streak.|Vuelve mañana para mantener tu racha.|Reviens demain pour continuer ta série.|Volte amanhã para manter a sequência.|Spiel morgen weiter, um deine Serie zu halten.|अपना सिलसिला जारी रखने के लिए कल फिर आएँ।|明天再来，继续保持连续天数。
Day streak|Días seguidos|Jours de suite|Dias seguidos|Tage in Folge|लगातार दिन|连续天数
Games explored|Juegos probados|Jeux découverts|Jogos explorados|Entdeckte Spiele|खेले गए खेल|已体验游戏
Saved on this device. Resets at local midnight.|En este dispositivo. Se reinicia a medianoche local.|Sur cet appareil. Réinitialisation à minuit heure locale.|Neste dispositivo. Reinicia à meia-noite local.|Auf diesem Gerät. Neustart um Mitternacht Ortszeit.|इस डिवाइस पर सहेजा गया। स्थानीय मध्यरात्रि में रीसेट होगा।|保存在此设备上。当地午夜重置。
Choose a game|Elige un juego|Choisis un jeu|Escolha um jogo|Spiel wählen|खेल चुनें|选择游戏
All|Todos|Tous|Todos|Alle|सभी|全部
Find a game|Buscar juego|Trouver un jeu|Buscar jogo|Spiel finden|खेल खोजें|查找游戏
Search games|Buscar juegos|Rechercher des jeux|Buscar jogos|Spiele suchen|खेल खोजें|搜索游戏
With friends|Con amigos|Entre amis|Com amigos|Mit Freunden|दोस्तों के साथ|和好友
City games|Ciudad|En ville|Cidade|Stadt|शहर|城市游戏
Arcade & field|Arcade y campo|Arcade et terrain|Arcade e campo|Arcade & Feld|आर्केड और मैदान|街机与户外
Solo|Individual|Solo|Solo|Allein|अकेले|单人
Solo or teams|Solo o equipos|Solo ou équipe|Solo ou equipes|Solo oder Team|अकेले या टीम|单人或组队
Field & water|Campo y agua|Terre et mer|Campo e água|Feld & Wasser|मैदान और पानी|海陆
Hunt 3 NPCs|Busca a 3 NPC|Traque 3 PNJ|Cace 3 NPCs|3 NPCs jagen|3 NPC खोजें|追捕 3 名 NPC
Hide from an NPC|Escóndete de un NPC|Échappe à un PNJ|Fuja de um NPC|Vor NPC verstecken|NPC से छिपें|躲避 NPC
Gather players|Reunir jugadores|Réunir les joueurs|Reunir jogadores|Spieler sammeln|खिलाड़ी बुलाएँ|召集玩家
Copy link|Copiar enlace|Copier le lien|Copiar link|Link kopieren|लिंक कॉपी करें|复制链接
Copied|Copiado|Copié|Copiado|Kopiert|कॉपी हुआ|已复制
Copy room invite|Copiar invitación|Copier l’invitation|Copiar convite|Einladung kopieren|निमंत्रण कॉपी करें|复制邀请
Full standings|Ver clasificación|Voir le classement|Ver classificação|Rangliste ansehen|पूरी रैंकिंग|完整排名
Surprise me|Sorpréndeme|Au hasard|Surpreenda-me|Zufällig|कोई भी|随机选择
Sports|Deportes|Sports|Esportes|Sport|खेलकूद|运动
Boards & cards|Mesa y cartas|Plateaux et cartes|Tabuleiro e cartas|Brett- und Kartenspiele|बोर्ड और ताश|棋牌
Around the city|En la ciudad|En ville|Pela cidade|In der Stadt|शहर में|城市探索
Field & water · Solo|Campo y agua · Solo|Terre et mer · Solo|Campo e água · Solo|Feld & Wasser · Solo|मैदान और पानी · अकेले|海陆 · 单人
All games|Todos los juegos|Tous les jeux|Todos os jogos|Alle Spiele|सभी खेल|全部游戏
Play|Jugar|Jouer|Jogar|Spielen|खेलें|开始
Rankings|Clasificación|Classement|Classificação|Rangliste|रैंकिंग|排行榜
Rules|Reglas|Règles|Regras|Regeln|नियम|规则
Start match|Iniciar partida|Lancer la partie|Iniciar partida|Partie starten|मैच शुरू करें|开始比赛
Watch match|Ver partida|Regarder la partie|Assistir à partida|Zuschauen|मैच देखें|观战
Play again|Jugar de nuevo|Rejouer|Jogar novamente|Erneut spielen|फिर खेलें|再玩一次
Leave|Salir|Quitter|Sair|Verlassen|छोड़ें|离开
Copy match invite|Copiar invitación|Copier l’invitation|Copiar convite|Einladung kopieren|निमंत्रण कॉपी करें|复制邀请链接
Practice|Practicar|Entraînement|Treinar|Training|अभ्यास|练习
Play with friends|Jugar con amigos|Jouer entre amis|Jogar com amigos|Mit Freunden spielen|दोस्तों के साथ खेलें|和好友玩
Start round|Iniciar ronda|Lancer la manche|Iniciar rodada|Runde starten|राउंड शुरू करें|开始回合
Leave round|Salir de la ronda|Quitter la manche|Sair da rodada|Runde verlassen|राउंड छोड़ें|退出回合
Join lobby|Entrar en la sala|Rejoindre le salon|Entrar na sala|Lobby beitreten|लॉबी में जाएँ|加入大厅
Leave lobby|Salir de la sala|Quitter le salon|Sair da sala|Lobby verlassen|लॉबी छोड़ें|离开大厅
Next round|Otra ronda|Manche suivante|Próxima rodada|Nächste Runde|अगला राउंड|下一回合
Room code|Código de sala|Code du salon|Código da sala|Raumcode|रूम कोड|房间码
Join room|Entrar|Rejoindre|Entrar|Beitreten|शामिल हों|加入房间
Copy code|Copiar código|Copier le code|Copiar código|Code kopieren|कोड कॉपी करें|复制房间码
Share|Compartir|Partager|Compartilhar|Teilen|शेयर करें|分享
Close|Cerrar|Fermer|Fechar|Schließen|बंद करें|关闭
Back|Volver|Retour|Voltar|Zurück|वापस|返回
Done|Listo|Terminé|Pronto|Fertig|हो गया|完成
Continue|Continuar|Continuer|Continuar|Weiter|आगे|继续
Cancel|Cancelar|Annuler|Cancelar|Abbrechen|रद्द करें|取消
Skip|Saltar|Passer|Pular|Überspringen|छोड़ें|跳过
Save|Guardar|Enregistrer|Salvar|Speichern|सेव करें|保存
Search|Buscar|Rechercher|Buscar|Suchen|खोजें|搜索
Sign in|Iniciar sesión|Connexion|Entrar|Anmelden|साइन इन करें|登录
Sign out|Salir|Déconnexion|Sair|Abmelden|साइन आउट करें|退出登录
Create account|Crear cuenta|Créer un compte|Criar conta|Konto erstellen|खाता बनाएँ|创建账号
Create account / Sign in|Crear cuenta o entrar|Compte ou connexion|Criar conta ou entrar|Registrieren oder anmelden|खाता बनाएँ या साइन इन करें|注册或登录
Continue as guest|Continuar como invitado|Continuer en invité|Continuar como visitante|Als Gast spielen|अतिथि बनकर खेलें|游客进入
Sign in to use Friends|Entra para usar Amigos|Connecte-toi pour voir tes amis|Entre para ver amigos|Für Freunde anmelden|दोस्तों के लिए साइन इन करें|登录后使用好友功能
Send requests and keep your friends across devices.|Envía solicitudes y conserva tus amigos en todos tus dispositivos.|Envoie des demandes et retrouve tes amis sur tous tes appareils.|Envie pedidos e acesse seus amigos em qualquer dispositivo.|Sende Anfragen und finde deine Freunde auf allen Geräten.|अनुरोध भेजें और किसी भी डिवाइस पर अपने दोस्तों से जुड़ें।|发送好友请求，在不同设备同步好友。
Email address|Correo electrónico|Adresse e-mail|E-mail|E-Mail-Adresse|ईमेल पता|电子邮箱
Send me a code|Enviar código|Envoyer le code|Enviar código|Code senden|कोड भेजें|发送验证码
Verify your email|Verifica tu correo|Confirme ton e-mail|Confirme seu e-mail|E-Mail bestätigen|ईमेल सत्यापित करें|验证邮箱
How to play|Cómo jugar|Comment jouer|Como jogar|Spielanleitung|कैसे खेलें|玩法
More options|Más opciones|Plus d’options|Mais opções|Mehr Optionen|और विकल्प|更多选项
Change outfit|Cambiar ropa|Changer de tenue|Trocar de roupa|Outfit ändern|पोशाक बदलें|更换服装
Controller|Mando|Manette|Controle|Controller|कंट्रोलर|手柄
Controller layout|Botones del mando|Commandes|Botões do controle|Tastenbelegung|कंट्रोलर बटन|按键设置
Edit controls|Editar botones|Modifier les touches|Editar botões|Tasten ändern|बटन बदलें|修改按键
Reset controls|Restablecer|Réinitialiser|Restaurar|Zurücksetzen|रीसेट करें|重置
Select an action, then press the new button to swap.|Elige una acción y pulsa el nuevo botón.|Choisis une action, puis appuie sur la nouvelle touche.|Escolha uma ação e pressione o novo botão.|Aktion auswählen, dann neue Taste drücken.|पहले क्रिया चुनें, फिर नया बटन दबाएँ।|选择操作，然后按下新按键。
Saved on this device.|Guardado en este dispositivo.|Enregistré sur cet appareil.|Salvo neste dispositivo.|Auf diesem Gerät gespeichert.|इस डिवाइस पर सेव किया गया।|已在此设备保存。
Select|Elegir|Choisir|Selecionar|Auswählen|चुनें|选择
Talk|Hablar|Parler|Conversar|Sprechen|बात करें|交谈
Map|Mapa|Carte|Mapa|Karte|नक्शा|地图
Assist|Ayuda|Aide|Ajuda|Hilfe|मदद|辅助
Brake|Frenar|Freiner|Frear|Bremsen|ब्रेक|刹车
Run|Correr|Courir|Correr|Rennen|दौड़ें|跑步
Controls|Controles|Commandes|Controles|Steuerung|नियंत्रण|操作
Menu|Menú|Menu|Menu|Menü|मेन्यू|菜单
Up|Arriba|Haut|Cima|Hoch|ऊपर|上
Down|Abajo|Bas|Baixo|Runter|नीचे|下
Left|Izquierda|Gauche|Esquerda|Links|बाएँ|左
Right|Derecha|Droite|Direita|Rechts|दाएँ|右
Open phone|Abrir teléfono|Ouvrir le téléphone|Abrir telefone|Telefon öffnen|फ़ोन खोलें|打开手机
Nearby voice|Voz cercana|Voix à proximité|Voz por perto|Stimmen in der Nähe|पास की आवाज़|附近语音
Nhyira · Can I bring you a cart?|Nhyira · ¿Te traigo un carrito?|Nhyira · Je t’apporte un chariot ?|Nhyira · Quer um carrinho?|Nhyira · Soll ich einen Wagen holen?|Nhyira · गाड़ी लाऊँ?|Nhyira · 要我推辆购物车吗？
Yes, please|Sí, gracias|Oui, merci|Sim, por favor|Ja, bitte|हाँ, कृपया|好的，谢谢
I’ll browse|Solo miraré|Je regarde|Só olhando|Ich schaue nur|बस देखना है|我自己逛
Park cart|Dejar carrito|Garer le chariot|Parar carrinho|Wagen abstellen|गाड़ी रोकें|停放购物车
Call Nhyira|Llamar a Nhyira|Appeler Nhyira|Chamar Nhyira|Nhyira rufen|Nhyira को बुलाएँ|呼叫 Nhyira
Browse all|Ver todo|Tout voir|Ver tudo|Alles ansehen|सब देखें|查看全部
Bag|Bolsa|Panier|Sacola|Tasche|बैग|购物袋
Add to bag|Añadir a la bolsa|Ajouter au panier|Adicionar à sacola|In die Tasche|बैग में डालें|加入购物袋
Add to cart|Añadir al carrito|Ajouter au panier|Adicionar ao carrinho|In den Warenkorb|कार्ट में डालें|加入购物车
Checkout|Pagar|Paiement|Finalizar|Zur Kasse|भुगतान|结账
Crouch|Agacharse|S’accroupir|Agachar|Ducken|झुकें|蹲下
Sit|Sentarse|S’asseoir|Sentar|Sitzen|बैठें|坐下
Lie down|Tumbarse|S’allonger|Deitar|Hinlegen|लेटें|躺下
Stand|Levantarse|Se lever|Levantar|Aufstehen|उठें|站起
Climb|Trepar|Grimper|Escalar|Klettern|चढ़ें|攀爬
Rally|Reagrupar|Rallier|Reunir|Rufen|बुलाएँ|集结
Cast web|Lanzar red|Tisser|Lançar teia|Netz werfen|जाल फेंकें|撒网
Grab|Atrapar|Attraper|Agarrar|Greifen|पकड़ें|抓取
Snap|Pinzar|Pincer|Pinçar|Zupacken|जकड़ें|夹击`;
export const phrases=source.split('\n').map(row=>row.split('|'));
export function translator(locale){
  const col=keys.indexOf(locale);
  const table=new Map(phrases.map(row=>[row[0],row[col]??row[0]]));
  return value=>{
    const key=value.trim();
    if(table.has(key))return value.replace(key,()=>table.get(key));
    if(/^[0-9–]+ players$/.test(key)&&col>0)return key.replace(' players',[' players',' jugadores',' joueurs',' jogadores',' Spieler',' खिलाड़ी',' 人'][col]);
    if(/^Bag · [0-9]+$/.test(key))return table.get('Bag')+key.slice(3);
    const games=key.match(/^All ([0-9]+) games and rules$/);
    if(games)return value.replace(key,table.get('All # games and rules').replace('#',games[1]));
    const from=key.match(/^From ([$€£].+)$/);
    return from?table.get('From')+' '+from[1]:value;
  };
}
