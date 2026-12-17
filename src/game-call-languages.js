// Each row is a gameplay event, two clear Maya calls, then two Kobby reactions.
// The first call also serves as a compact Ludo board label.
function script(rows){
  return Object.fromEntries(rows.trim().split('\n').map(row=>{
    const [event,...takes]=row.split('|');
    return [event,takes];
  }));
}

export const localizedCalls={
es:script(`
ludo-six|¡Seis!|¡Tira otra vez!|¡Mira quién apareció!|Disimula un poco.
ludo-double|¡Doble seis!|¡Dos seguidos!|¿De quién es ese dado?|Qué casualidad, ¿no?
ludo-bust|¡Tres seises!|Pierdes el turno.|Se acabó la fiesta.|Tanta suerte cansa.
ludo-win|¡Victoria!|¡Las cuatro en casa!|¡Que venga seguridad!|Hoy invitas tú.
ludo-capture|¡Captura!|Vuelve a la salida.|¡El taxi ya llegó!|Buen viaje de vuelta.
ludo-reverse|¡Captura atrás!|¡Captura en reversa!|¿Y el retrovisor?|¡Hasta marcha atrás!
ludo-sidekick|¡Captura lateral!|¡Por el costado!|¿Y ese cambio de carril?|¡Por la puerta lateral!
ludo-close|¡Por poco!|¡Justo en la puerta!|Ya olía a cena.|Tenías la llave lista.
ludo-block|¡Bloqueo!|Paso cerrado.|Vuelve mañana.|¿Trajiste merienda?
ludo-home|¡En casa!|Ficha a salvo.|¡Encontraste la dirección!|¿Qué tal el paseo?
ludo-last|¡Queda una!|¡La última ficha!|Sin presión, ¿eh?|No te duermas.
oware-chain|¡Varias capturas!|¡Gran cosecha!|Deja algo para mañana.|¿Te llevas el tablero?
chess-promotion|¡Promoción!|¡Peón coronado!|Ese peón tenía planes.|¡Qué rápido ascienden!
dame-chain|¡Salto múltiple!|¡Otra captura!|¡Déjale alguna!|¿Liquidación total?
dominoes-last|¡Una ficha!|¡Solo queda una!|¿Ya sudan las manos?|Qué poco pesa eso.
dots-chain|¡Varias cajas!|¡Una tras otra!|Subió el alquiler.|¿Compraste la calle?
pool-pot|¡Dentro!|¡Bien metida!|Lo tenías calculado, ¿no?|Claro, era el plan.
bowling-strike|¡Pleno!|¡Los diez!|¡Tenían familia!|¿Ni uno de pie?
bowling-double|¡Dos plenos!|¡Doble pleno!|Ya entendimos.|Guarda algo para luego.
bowling-turkey|¡Tres plenos!|¡Tres seguidos!|¡Que descanse la pista!|¿Quién invitó al profesional?
bowling-spare|¡Semipleno!|¡Cayeron todos!|¡Menudo rescate!|A la segunda, claro.
golf-close|¡Muy cerca!|Junto al hoyo.|¿El casi cuenta?|Aún te queda un golpe.
golf-in|¡Dentro!|¡Al hoyo!|Ya podemos respirar.|¡Ahí estaba el hoyo!
kart-finish|¡Meta!|¡Bandera a cuadros!|¿Dónde están los frenos?|Ahora al taller.
maze-finish|¡Salida!|¡Lo lograste!|Ya íbamos a buscarte.|¡Vuelve la civilización!
pilolo-last|¡Queda un palo!|¡Busca el último!|Mira bajo tus pies.|¡Revisa los arbustos!
hunter-escape|¡Te escapaste!|¡Sigue corriendo!|Di que era el plan.|No respires tan fuerte.
hunter-caught|¡Te atraparon!|¡Te encontraron!|Gran escondite, sí.|Te oímos respirar.
archery-ten|¡Diez!|¡En el centro!|Pobre diana.|¿Ahora sin mirar?
boat-finish|¡Meta!|¡Carrera terminada!|¡Seguimos a flote!|¿Quién trajo toalla?
hockey-streak|¡Racha de goles!|¡Otro gol!|¿Portería abierta?|Que cierren la puerta.
tennis-rally|¡Gran intercambio!|¡Qué peloteo!|Me duele el cuello.|¿Piensan parar?
football-streak|¡Otro gol!|¡Vaya racha!|¿Descansa el portero?|¿Dónde está el portero?
hoops-streak|¡Otra canasta!|¡En racha!|¿Te debe dinero el aro?|Guarda una para mañana.
darts-streak|¡Buena puntería!|¡Qué precisión!|¿Practicas a escondidas?|¿Quién te dejó calentar?
beat-streak|¡Buen ritmo!|¡Sigue así!|¡La pista es tuya!|Ya vimos los pasos.
`),
fr:script(`
ludo-six|Six !|On relance !|Ah, te voilà !|Fais semblant d’être surpris.
ludo-double|Double six !|Deux de suite !|Il est à qui, ce dé ?|Tiens donc.
ludo-bust|Trois six !|Tour perdu.|La fête est finie.|On en voulait encore ?
ludo-win|Victoire !|Les quatre sont rentrés !|Appelez la sécurité !|C’est ta tournée.
ludo-capture|Prise !|Retour au départ.|Ton taxi est là !|Bon voyage !
ludo-reverse|Prise arrière !|Prise en reculant !|Et le rétroviseur ?|Même en marche arrière !
ludo-sidekick|Prise de côté !|Sur le flanc !|On change de voie ?|Par la petite porte !
ludo-close|Si près !|Juste à l’entrée !|Tu avais déjà les clés.|Ça sentait le dîner.
ludo-block|Barrage !|Passage fermé.|Reviens demain.|Tu as pris un sandwich ?
ludo-home|À l’abri !|Le pion est rentré.|Tu as retrouvé l’adresse !|Belle balade ?
ludo-last|Encore un !|Dernier pion !|Pas de pression.|Ne t’endors pas.
oware-chain|Prises en série !|Belle récolte !|Laisse-nous une graine.|Tu prends aussi le plateau ?
chess-promotion|Promotion !|Le pion est promu.|Il avait de l’ambition.|Quelle carrière !
dame-chain|Prises multiples !|Encore une prise !|Laisse-lui un pion !|Tout doit disparaître ?
dominoes-last|Un domino !|Il n’en reste qu’un !|Ça transpire déjà ?|La main est légère.
dots-chain|Plusieurs cases !|Et encore une !|Les loyers montent.|Toute la rue est à toi ?
pool-pot|Dans la poche !|Bille empochée !|C’était voulu, hein ?|Comme prévu, paraît-il.
bowling-strike|Strike !|Les dix !|Les pauvres quilles !|Même pas une debout ?
bowling-double|Deux strikes !|Doublé !|On a compris.|Garde quelques quilles.
bowling-turkey|Trois strikes !|Trois de suite !|La piste demande une pause.|Qui a invité le pro ?
bowling-spare|Spare !|Toutes à terre !|Beau sauvetage !|Il fallait deux essais.
golf-close|Tout près !|Au bord du trou.|Presque, ça compte ?|Il faut encore putter.
golf-in|Dedans !|Dans le trou !|On respire enfin.|Ah, il était là !
kart-finish|Arrivée !|Drapeau à damier !|Tu as des freins ?|Direction le garage.
maze-finish|Sortie !|Tu as réussi !|On allait lancer les secours.|Enfin de retour !
pilolo-last|Un bâton !|Cherche le dernier !|Regarde sous tes pieds.|Secoue les buissons !
hunter-escape|Tu as semé la bête !|Continue !|Dis que c’était prévu.|Respire moins fort.
hunter-caught|Attrapé !|Fin de la fuite.|Super, la cachette.|On t’entendait respirer.
archery-ten|Dix points !|En plein centre !|Pauvre cible.|Les yeux fermés, maintenant ?
boat-finish|Arrivée !|Course terminée !|On flotte encore !|Qui a une serviette ?
hockey-streak|Encore un but !|Belle série !|C’est portes ouvertes ?|Fermez la porte !
tennis-rally|Quel échange !|Ça continue !|J’ai mal au cou.|Vous comptez arrêter ?
football-streak|But sur but !|Encore un !|Le gardien est en pause ?|Où est le gardien ?
hoops-streak|Encore un panier !|Belle série !|Ce panier te doit de l’argent ?|Gardes-en pour demain.
darts-streak|Quelle précision !|En pleine forme !|Tu t’entraînes en secret ?|Qui t’a laissé t’échauffer ?
beat-streak|Bon rythme !|Garde le tempo !|La piste est à toi !|On a vu tes pas.
`),
pt:script(`
ludo-six|Seis!|Jogue de novo!|Olha quem apareceu!|Finge surpresa.
ludo-double|Dois seis!|Dois seguidos!|De quem é esse dado?|Que coincidência!
ludo-bust|Três seis!|Perdeu a vez.|Acabou a festa.|Queria mais, né?
ludo-win|Vitória!|As quatro em casa!|Chamem a segurança!|Hoje você paga.
ludo-capture|Captura!|Volte ao início.|Seu táxi chegou!|Boa viagem de volta!
ludo-reverse|Captura de ré!|Pegou por trás!|Cadê o retrovisor?|Até de ré, hein?
ludo-sidekick|Captura lateral!|Pegou de lado!|Mudou de faixa, foi?|Pela porta lateral!
ludo-close|Quase!|Bem na entrada!|Já dava pra sentir o cheiro da janta.|A chave já estava na mão.
ludo-block|Bloqueio!|Passagem fechada.|Volte amanhã.|Trouxe lanche?
ludo-home|Em casa!|Peça a salvo.|Achou o endereço!|Gostou do passeio?
ludo-last|Falta uma!|Última peça!|Sem pressão, viu?|Não dorme agora!
oware-chain|Várias capturas!|Bela colheita!|Deixa uma semente!|Vai levar o tabuleiro?
chess-promotion|Promoção!|Peão promovido!|Esse peão tinha planos.|Subiu na vida!
dame-chain|Captura em série!|Mais um salto!|Deixa uma peça!|É liquidação?
dominoes-last|Uma peça!|Só falta uma!|Tá suando já?|Que mão leve!
dots-chain|Vários quadrados!|Mais um quadrado!|O aluguel subiu.|Comprou a rua toda?
pool-pot|Caiu!|Na caçapa!|Foi de propósito, né?|Tudo planejado, sei.
bowling-strike|Strike!|Os dez!|Os pinos tinham família!|Nem um de pé?
bowling-double|Dois strikes!|Dois seguidos!|Já entendemos.|Deixa uns pinos aí.
bowling-turkey|Três strikes!|Três seguidos!|Dá um descanso pra pista!|Quem chamou o profissional?
bowling-spare|Spare!|Derrubou todos!|Salvou, hein?|Na segunda deu.
golf-close|Quase lá!|Perto do buraco.|Quase vale?|Ainda falta uma.
golf-in|Entrou!|No buraco!|Dá pra respirar.|Achou o buraco!
kart-finish|Chegada!|Bandeirada!|Cadê o freio?|Agora é oficina.
maze-finish|Saída!|Você conseguiu!|Já íamos te buscar.|Voltou à civilização!
pilolo-last|Falta um palito!|Ache o último!|Olha nos seus pés.|Já viu no arbusto?
hunter-escape|Escapou!|Continue correndo!|Diz que foi de propósito.|Respira mais baixo.
hunter-caught|Pegou!|Fim da fuga.|Ótimo esconderijo, hein?|Ouvi sua respiração.
archery-ten|Dez pontos!|Bem no centro!|Coitado do alvo.|Agora de olhos fechados?
boat-finish|Chegada!|Corrida concluída!|Ainda estamos boiando!|Trouxe toalha?
hockey-streak|Outro gol!|Que sequência!|Tá aberto hoje?|Fecha a porta!
tennis-rally|Que troca de bolas!|Ninguém cede!|Meu pescoço dói.|Vão parar quando?
football-streak|Gol atrás de gol!|Mais um!|O goleiro tá de folga?|Cadê o goleiro?
hoops-streak|Outra cesta!|Que sequência!|Esse aro te deve dinheiro?|Guarda uma pra amanhã.
darts-streak|Boa mira!|Que precisão!|Treinou escondido?|Quem deixou você aquecer?
beat-streak|Bom ritmo!|Continue assim!|A pista é sua!|Já vimos esses passos.
`),
de:script(`
ludo-six|Sechs!|Noch mal würfeln!|Da ist sie ja!|Tu wenigstens überrascht.
ludo-double|Doppelsechs!|Zweimal sechs!|Wem gehört der Würfel?|Was für ein Zufall.
ludo-bust|Drei Sechsen!|Zug vorbei.|Schluss mit lustig.|Noch eine gewünscht?
ludo-win|Gewonnen!|Alle vier im Ziel!|Holt den Sicherheitsdienst!|Du gibst einen aus.
ludo-capture|Geschlagen!|Zurück zum Start.|Dein Taxi ist da!|Gute Heimreise!
ludo-reverse|Rückwärtstreffer!|Rückwärts geschlagen!|Wo ist der Rückspiegel?|Sogar im Rückwärtsgang!
ludo-sidekick|Seitentreffer!|Von der Seite!|Spur gewechselt, was?|Durch die Seitentür!
ludo-close|So knapp!|Direkt vorm Ziel!|Der Schlüssel steckte schon.|Du warst fast zu Hause!
ludo-block|Blockade!|Weg gesperrt.|Versuch’s morgen.|Hast du Proviant dabei?
ludo-home|Im Ziel!|Sicher angekommen.|Adresse gefunden!|Schöner Ausflug?
ludo-last|Noch eine!|Die letzte Figur!|Bloß kein Druck.|Nicht einschlafen!
oware-chain|Mehrfachfang!|Reiche Ernte!|Lass uns ein Korn übrig.|Nimm doch gleich das Brett!
chess-promotion|Umwandlung!|Bauer umgewandelt.|Der hatte große Pläne.|Steile Karriere!
dame-chain|Mehrfachsprung!|Noch ein Sprung!|Lass einen Stein übrig!|Alles muss raus?
dominoes-last|Ein Stein!|Noch ein Stein!|Schon nervös?|Leichtes Gepäck.
dots-chain|Mehrere Kästchen!|Eins nach dem anderen!|Die Miete steigt.|Gehört dir die Straße?
pool-pot|Versenkt!|Sauber gelocht!|War Absicht, oder?|Genau wie geplant. Klar.
bowling-strike|Strike!|Alle zehn!|Die hatten Familien!|Keiner mehr übrig?
bowling-double|Zwei Strikes!|Doppeltreffer!|Wir haben’s verstanden.|Lass ein paar stehen.
bowling-turkey|Drei Strikes!|Drei in Folge!|Die Bahn braucht Pause.|Wer hat den Profi eingeladen?
bowling-spare|Spare!|Alle abgeräumt!|Gerade noch gerettet!|Zweiter Versuch zählt.
golf-close|Ganz knapp!|Direkt am Loch.|Zählt fast auch?|Ein Putt fehlt noch.
golf-in|Drin!|Eingelocht!|Endlich durchatmen.|Da war das Loch!
kart-finish|Im Ziel!|Zielflagge!|Wo sind die Bremsen?|Ab in die Werkstatt.
maze-finish|Ausgang erreicht!|Geschafft!|Wir wollten dich schon suchen.|Zurück in der Zivilisation!
pilolo-last|Ein Stab fehlt!|Such den letzten!|Schau unter deine Füße.|Schon im Busch gesucht?
hunter-escape|Entkommen!|Weiterlaufen!|Sag, das war geplant.|Atme leiser.
hunter-caught|Erwischt!|Gefangen!|Tolles Versteck.|Ich hörte dich atmen.
archery-ten|Zehn Punkte!|Ins Schwarze!|Arme Zielscheibe.|Jetzt mit geschlossenen Augen?
boat-finish|Im Ziel!|Rennen beendet!|Wir schwimmen noch!|Wer hat ein Handtuch?
hockey-streak|Noch ein Tor!|Torserie!|Tag der offenen Tür?|Macht die Tür zu!
tennis-rally|Langer Ballwechsel!|Keiner gibt nach!|Mein Nacken tut weh.|Wollt ihr mal aufhören?
football-streak|Tor um Tor!|Was für eine Serie!|Torwart in der Pause?|Wo ist der Torwart?
hoops-streak|Noch ein Korb!|Treffer in Serie!|Schuldet dir der Korb Geld?|Heb dir einen für morgen auf.
darts-streak|Treffsicher!|Starke Serie!|Heimlich geübt?|Wer ließ dich üben?
beat-streak|Im Takt!|Weiter so!|Die Bühne gehört dir!|Wir sehen deine Schritte.
`),
hi:script(`
ludo-six|छक्का!|फिर से फेंको!|लो, आ गए जनाब!|थोड़ा हैरान भी हो लो।
ludo-double|दो छक्के!|लगातार दो छक्के!|ये पासा किसका है?|वाह, क्या संयोग है!
ludo-bust|तीन छक्के!|चाल गई।|बस, पार्टी खत्म।|और चाहिए था?
ludo-win|जीत गए!|चारों गोटियाँ घर पर!|सिक्योरिटी बुलाओ!|आज दावत तुम्हारी।
ludo-capture|गोटी कटी!|वापस शुरुआत पर।|तुम्हारी टैक्सी आ गई!|सफ़र शुभ हो!
ludo-reverse|उलटी काट!|पीछे से काटा!|पीछे का शीशा कहाँ है?|रिवर्स में भी!
ludo-sidekick|बगल से काटा!|किनारे से वार!|लेन बदल ली क्या?|बगल के रास्ते से!
ludo-close|बस ज़रा सा!|घर के दरवाज़े पर!|चाबी भी निकाल ली थी।|खाने की खुशबू आ रही थी!
ludo-block|रास्ता बंद!|नाकाबंदी!|कल आना।|खाना लाए हो?
ludo-home|घर पहुँची!|गोटी सुरक्षित है।|पता मिल गया!|कैसी रही सैर?
ludo-last|एक बाकी!|आखिरी गोटी!|कोई दबाव नहीं है।|अब सो मत जाना!
oware-chain|कई खाने जीते!|बढ़िया फसल!|एक बीज छोड़ दो!|बोर्ड भी ले जाओ।
chess-promotion|पदोन्नति!|प्यादा आगे बढ़ा!|इरादे तो बड़े थे।|क्या तरक्की है!
dame-chain|कई गोटियाँ कटीं!|एक और छलांग!|एक तो छोड़ दो!|सब बेच रहे हो क्या?
dominoes-last|एक टाइल!|बस एक बची!|पसीना आ रहा है?|हाथ हल्का लग रहा है।
dots-chain|कई डिब्बे!|एक के बाद एक!|किराया बढ़ गया।|पूरी गली खरीद ली?
pool-pot|अंदर!|गेंद जेब में!|जानबूझकर किया ना?|हाँ, यही प्लान था।
bowling-strike|स्ट्राइक!|दसों गिर गए!|उनके भी परिवार थे!|एक भी नहीं छोड़ा?
bowling-double|दो स्ट्राइक!|लगातार दो!|समझ गए, भाई।|कुछ तो छोड़ दो।
bowling-turkey|तीन स्ट्राइक!|लगातार तीन!|लेन को आराम दो।|प्रो को किसने बुलाया?
bowling-spare|स्पेयर!|सारे गिर गए!|बाल बाल बचे!|दूसरी बार सही।
golf-close|बहुत करीब!|छेद के पास।|लगभग का अंक मिलेगा?|एक शॉट और।
golf-in|अंदर!|गेंद छेद में!|अब साँस ले सकते हैं।|अच्छा, यहाँ था!
kart-finish|रेस पूरी!|फिनिश लाइन पार!|ब्रेक कहाँ हैं?|अब गैराज चलो।
maze-finish|बाहर आ गए!|रास्ता मिल गया!|खोज दल भेजने वाले थे।|दुनिया में वापसी!
pilolo-last|एक डंडी बाकी!|आखिरी डंडी ढूँढो!|पैरों के नीचे देखो।|झाड़ियों में देखा?
hunter-escape|बच गए!|भागते रहो!|बोलो यही प्लान था।|धीरे साँस लो।
hunter-caught|पकड़े गए!|खेल खत्म!|क्या खूब छिपे थे!|साँस सुनाई दे रही थी।
archery-ten|दस अंक!|सीधा बीच में!|बेचारा निशाना।|अब आँखें बंद करके?
boat-finish|रेस पूरी!|मंज़िल पार!|अभी तक डूबे नहीं!|तौलिया लाए हो?
hockey-streak|एक और गोल!|लगातार गोल!|आज सबके लिए खुला है?|दरवाज़ा बंद करो!
tennis-rally|क्या रैली है!|खेल जारी है!|मेरी गर्दन दुख रही है।|कभी रुकोगे भी?
football-streak|गोल पर गोल!|एक और गोल!|कीपर छुट्टी पर है?|कीपर कहाँ है?
hoops-streak|एक और बास्केट!|लगातार निशाने!|उधार वसूल रहे हो क्या?|कल के लिए भी छोड़ो।
darts-streak|सटीक निशाना!|क्या लय है!|चुपके से अभ्यास किया?|किसने अभ्यास करने दिया?
beat-streak|सही ताल!|ऐसे ही चलते रहो!|मंच तुम्हारा है!|हाँ, देख लिए कदम।
`),
zh:script(`
ludo-six|六点！|再掷一次！|哟，总算来了！|装作惊讶一下嘛。
ludo-double|连出两个六！|又是六点！|谁带的骰子？|还真巧啊。
ludo-bust|三个六！|这回合结束了。|好戏散场。|还想再来一个？
ludo-win|赢了！|四枚全到家！|快叫保安！|今天你请客。
ludo-capture|吃子！|回到起点。|车到了，请上车！|一路顺风！
ludo-reverse|反向吃子！|向后吃子！|后视镜呢？|倒车也行啊！
ludo-sidekick|侧面吃子！|从旁边出击！|变道打灯了吗？|走侧门啊！
ludo-close|就差一点！|就在家门口！|钥匙都掏出来了。|都闻到饭香了。
ludo-block|封路！|前方封锁！|明天再来吧。|带干粮了吗？
ludo-home|到家了！|安全抵达。|总算认路了！|风景不错吧？
ludo-last|还剩一枚！|最后一枚！|别紧张啊。|可别睡着了！
oware-chain|连续收获！|大丰收！|留一颗吧！|棋盘也带走吧。
chess-promotion|升变！|小兵升变！|这小兵有想法。|升职真快！
dame-chain|连续跳吃！|又吃一枚！|给人留一枚吧！|清仓大甩卖？
dominoes-last|还剩一张！|最后一张！|手心出汗了吧？|手里挺轻啊。
dots-chain|连占多格！|又占一格！|房租要涨了。|整条街都是你的？
pool-pot|进袋！|好球！|故意的吧？|对，计划之中。
bowling-strike|全中！|十瓶全倒！|球瓶也有家人啊！|一个也不留？
bowling-double|连续两次全中！|二连击！|知道你厉害了。|留几个吧。
bowling-turkey|连续三次全中！|三连击！|让球道歇歇吧！|谁请来的高手？
bowling-spare|补中！|全倒了！|好险啊！|第二次也算。
golf-close|就差一点！|紧贴洞口。|差一点算吗？|还得再推一杆。
golf-in|进洞！|球进了！|终于能喘气了。|原来洞在这儿！
kart-finish|冲线！|方格旗挥起来了！|刹车呢？|去修车吧。
maze-finish|找到出口了！|成功出迷宫！|差点派人去找你。|欢迎回到人间！
pilolo-last|还剩一根！|找到最后一根！|看看脚底下。|草丛找过了吗？
hunter-escape|甩掉了！|继续跑！|就说你是故意的。|呼吸轻点。
hunter-caught|被抓了！|无处可逃！|藏得真好啊。|听到你喘气了。
archery-ten|十环！|正中靶心！|可怜的靶子。|闭眼试试？
boat-finish|冲过终点！|比赛结束！|居然没沉！|带毛巾了吗？
hockey-streak|又进一球！|连续得分！|今天大门敞开？|快关门！
tennis-rally|精彩对攻！|还在继续！|我脖子都酸了。|打算打到几点？
football-streak|连连进球！|又进一球！|守门员休假了？|门将去哪了？
hoops-streak|又进了！|手感火热！|篮筐欠你钱吗？|留一个给明天吧。
darts-streak|精准命中！|手感真好！|偷偷练过吧？|谁让你热身的？
beat-streak|节奏正好！|保持节拍！|舞台归你了！|看到你的舞步了。
`),
};

// A host can also react to a game being watched from the street. Use the
// same language and cast as the seated player's calls, even with no recording.
export const parkCalls={
en:script(`
start|Here we go!|The game begins.|Pull up a chair.|All eyes on you.
finish|Game over.|Well played!|Somebody wants a rematch.|Who’s telling the story?
draw|It’s a draw.|All square.|So we’re doing this again?|Nobody’s buying lunch.
check|Check!|The king is in check.|Your Majesty, move!|Trouble at the palace.
capture|A capture!|Piece taken.|Did you need that one?|Gone before lunch.
setback|Back to the yard.|Back to the start.|Chale, your bus is here.|Oya, back home!
maze|They made it out!|Exit reached.|Cancel the search party!|Still got the map?
pilolo|Last stick found!|Bring the sticks back!|Check your pockets.|Now find your way back.
seek|Time’s up!|The hunt is over.|You can breathe now.|Come out, we’re done.
`),
es:script(`
start|¡Empezamos!|¡Comienza la partida!|Trae una silla.|Todos te miran.
finish|Fin de la partida.|¡Bien jugado!|Alguien quiere revancha.|¿Quién lo va a contar?
draw|Empate.|Quedaron iguales.|¿Otra vez?|Nadie invita hoy.
check|¡Jaque!|Rey en jaque.|¡Muévase, majestad!|Problemas en palacio.
capture|¡Captura!|Pieza capturada.|¿La necesitabas?|Esa ya se fue.
setback|Vuelta al inicio.|Regresa a la salida.|Tu autobús llegó.|¡A casa!
maze|¡Salieron!|Salida alcanzada.|¡Cancelen la búsqueda!|¿Tienes el mapa?
pilolo|¡Último palo encontrado!|¡Lleva los palos de vuelta!|Revisa los bolsillos.|Ahora busca el camino de vuelta.
seek|¡Tiempo!|Terminó la caza.|Ya puedes respirar.|Sal, ya acabó.
`),
fr:script(`
start|C’est parti !|La partie commence.|Prends une chaise.|Tout le monde te regarde.
finish|Partie terminée.|Bien joué !|On veut la revanche !|Qui va raconter ça ?
draw|Égalité.|Match nul.|On recommence ?|Personne ne paie sa tournée.
check|Échec !|Le roi est en échec.|Bougez, Majesté !|Panique au palais.
capture|Prise !|Pièce prise.|Tu en avais besoin ?|Déjà partie !
setback|Retour au départ.|Retour à la base.|Ton bus est là.|À la maison !
maze|Ils sont sortis !|Sortie atteinte.|Annulez les recherches !|Tu as encore le plan ?
pilolo|Dernier bâton trouvé !|Rapportez les bâtons !|Vérifie tes poches.|Retrouve le chemin maintenant.
seek|Temps écoulé !|Fin de la chasse.|Tu peux respirer.|Sors, c’est fini.
`),
pt:script(`
start|Vamos começar!|Começou a partida.|Puxa uma cadeira.|Todo mundo de olho.
finish|Fim da partida.|Bom jogo!|Alguém quer revanche.|Quem vai contar essa?
draw|Empate.|Tudo igual.|Outra vez?|Ninguém paga o almoço.
check|Xeque!|Rei em xeque.|Mexe aí, majestade!|Confusão no palácio.
capture|Captura!|Peça capturada.|Precisava dessa?|Essa já era.
setback|Volte ao início.|De volta à base.|Seu ônibus chegou.|Pra casa!
maze|Conseguiram sair!|Saída alcançada.|Cancela a busca!|Ainda tem o mapa?
pilolo|Último palito encontrado!|Traga os palitos de volta!|Confere os bolsos.|Agora acha a volta.
seek|Acabou o tempo!|Fim da caça.|Pode respirar.|Pode sair, acabou.
`),
de:script(`
start|Los geht’s!|Spielbeginn.|Hol dir einen Stuhl.|Alle schauen zu.
finish|Spielende.|Gut gespielt!|Da will jemand Revanche.|Wer erzählt das jetzt?
draw|Unentschieden.|Gleichstand.|Noch eine Runde?|Heute zahlt keiner.
check|Schach!|Der König steht im Schach.|Bewegung, Majestät!|Ärger im Palast.
capture|Geschlagen!|Figur geschlagen.|Brauchtest du die noch?|Schon weg!
setback|Zurück zum Start.|Ab ins Haus.|Dein Bus ist da.|Ab nach Hause!
maze|Sie sind draußen!|Ausgang erreicht.|Sucht nicht weiter!|Noch eine Karte dabei?
pilolo|Letzter Stab gefunden!|Stäbe zurückbringen!|Schau in deine Taschen.|Jetzt den Rückweg finden.
seek|Zeit um!|Jagd vorbei.|Du kannst wieder atmen.|Komm raus, es ist vorbei.
`),
hi:script(`
start|चलिए शुरू करें!|खेल शुरू!|कुर्सी खींच लो।|सब देख रहे हैं।
finish|खेल खत्म।|अच्छा खेले!|कोई फिर से खेलेगा।|कहानी कौन सुनाएगा?
draw|बराबरी।|मैच ड्रॉ।|फिर से खेलें?|दावत बच गई।
check|शह!|राजा को शह!|हिलिए महाराज!|महल में खलबली।
capture|मोहरा गया!|मोहरा कटा!|इसकी ज़रूरत थी?|ये भी गया।
setback|वापस शुरुआत पर।|फिर से शुरू।|बस आ गई।|घर चलो!
maze|बाहर आ गए!|निकास मिल गया!|खोज बंद करो!|नक्शा अभी भी है?
pilolo|आखिरी डंडी मिली!|डंडियाँ वापस लाओ!|जेब देख लो।|अब वापसी का रास्ता ढूँढो।
seek|समय खत्म!|तलाश खत्म!|अब साँस लो।|बाहर आ जाओ।
`),
zh:script(`
start|开始了！|比赛开始！|搬个椅子来。|大家都看着呢。
finish|比赛结束。|打得好！|有人想再来一局。|这事谁来讲？
draw|平局。|双方战平。|还得再来一局？|今天没人请客。
check|将军！|王被将军！|陛下，该动了！|宫里出事了。
capture|吃子！|棋子被吃了。|你还要这枚吗？|这就没了！
setback|回到起点。|返回基地。|你的车来了。|回家吧！
maze|出来了！|到达出口！|不用再找人了！|地图还在吗？
pilolo|最后一根找到了！|把木棍带回来！|检查一下口袋。|现在找回去的路吧。
seek|时间到！|追捕结束！|可以喘气了。|出来吧，结束了。
`),
};
