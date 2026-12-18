// Each row is a gameplay event, equal sets of Maya calls and Kobby reactions.
// The first call also serves as a compact Ludo board label.
function script(rows){
  return Object.fromEntries(rows.trim().split('\n').map(row=>{
    const [event,...takes]=row.split('|');
    return [event,takes];
  }));
}

export const localizedCalls={
es:script(`
ludo-six|¡Seis!|¡Tira otra vez!|Otro turno.|¡Un seis en el dado!|¡Mira quién apareció!|Disimula un poco.|¡Se oyó hasta aquí!|¿Vas a tirar todo el día?
ludo-double|¡Doble seis!|¡Dos seguidos!|Dos veces seis.|Repites con otro seis.|¿De quién es ese dado?|Qué casualidad, ¿no?|¿Tú otra vez?|Ese dado te conoce.
ludo-bust|¡Tres seises!|Pierdes el turno.|Turno terminado.|Tres y pasas.|Hasta aquí llegaste.|Ese dado pide descanso.|Ya era hora.|Deja jugar a los demás.
ludo-win|¡Victoria!|¡Las cuatro en casa!|¡Partida ganada!|Entró la cuarta.|¡Que venga seguridad!|Hoy invitas tú.|¡A firmar autógrafos!|¿Quién pidió revancha?
ludo-capture|¡Captura!|Vuelve a la salida.|¡Ficha fuera!|Regresa al inicio.|¡El taxi ya llegó!|Buen viaje de vuelta.|¡Recoge tus cosas!|Se te fue el autobús.
ludo-reverse|¡Captura atrás!|¡Captura en reversa!|¡Hacia atrás!|Captura por detrás.|¿Y el retrovisor?|¡Hasta marcha atrás!|¡Sin mirar atrás!|¿Y los frenos?
ludo-sidekick|¡Captura lateral!|¡Por el costado!|¡Por el lateral!|Cambio de carril.|¿Y ese cambio de carril?|¡Por la puerta lateral!|¡Pon el intermitente!|¿Por ahí también?
ludo-close|¡Por poco!|¡Justo en la puerta!|A un paso de casa.|Casi llegaba.|Ya olía a cena.|Tenías la llave lista.|¡Hasta abriste la puerta!|Ya olía a café.
ludo-block|¡Bloqueo!|Paso cerrado.|No hay paso.|Camino cerrado.|Vuelve mañana.|¿Trajiste merienda?|¡Qué atasco!|Aquí toca esperar.
ludo-home|¡En casa!|Ficha a salvo.|¡Llegó la ficha!|Una más a salvo.|¡Encontraste la dirección!|¿Qué tal el paseo?|¡Por fin en casa!|¿Tomaste el camino largo?
ludo-last|¡Queda una!|¡La última ficha!|Falta una ficha.|Tres dentro.|Sin presión, ¿eh?|No te duermas.|¿Ya ves la meta?|No celebres aún.
oware-chain|¡Varias capturas!|¡Gran cosecha!|¡Capturas en cadena!|Deja algo para mañana.|¿Te llevas el tablero?|¿Necesitas otro cuenco?
chess-mate|Jaque mate.|Es mate.|El rey no tiene salida.|¿Quién lo vio venir?|¡Un taxi para el rey!|Se acabaron las casillas, jefe.
chess-promotion|¡Promoción!|¡Peón coronado!|Peón al final.|Ese peón tenía planes.|¡Qué rápido ascienden!|¡De peón a jefe!
dame-chain|¡Salto múltiple!|¡Otra captura!|¡Saltos seguidos!|¡Déjale alguna!|¿Liquidación total?|¡Qué prisa!
dominoes-last|¡Una ficha!|¡Solo queda una!|Última ficha en mano.|¿Ya sudan las manos?|Qué poco pesa eso.|¿La escondemos?
dots-chain|¡Varias cajas!|¡Una tras otra!|¡Cajas en cadena!|Subió el alquiler.|¿Compraste la calle?|¿Alquilas alguna?
pool-pot|¡Dentro!|¡Bien metida!|¡A la tronera!|Lo tenías calculado, ¿no?|Claro, era el plan.|¿También ensayaste la cara?
bowling-strike|¡Pleno!|¡Los diez!|¡Diez de un tiro!|¡Tenían familia!|¿Ni uno de pie?|¡Deja alguno!
bowling-double|¡Dos plenos!|¡Doble pleno!|¡Dos seguidos!|Ya entendimos.|Guarda algo para luego.|¿Trajiste tu propia pista?
bowling-turkey|¡Tres plenos!|¡Tres seguidos!|¡Triple pleno!|¡Que descanse la pista!|¿Quién invitó al profesional?|¡Que alguien revise esos zapatos!
bowling-spare|¡Semipleno!|¡Cayeron todos!|¡No queda ninguno!|¡Menudo rescate!|A la segunda, claro.|¡No dejaste testigos!
golf-close|¡Muy cerca!|Junto al hoyo.|Casi entra.|¿El casi cuenta?|Aún te queda un golpe.|¡El hoyo dijo que no!
golf-in|¡Dentro!|¡Al hoyo!|¡Cayó la bola!|Ya podemos respirar.|¡Ahí estaba el hoyo!|¡Por fin te hizo caso!
kart-finish|¡Meta!|¡Bandera a cuadros!|¡Cruzaste la línea!|¿Dónde están los frenos?|Ahora al taller.|¿Quién paga las ruedas?
maze-finish|¡Salida!|¡Lo lograste!|¡Fuera del laberinto!|Ya íbamos a buscarte.|¡Vuelve la civilización!|¿Te gustó el paseo?
pilolo-last|¡Queda un palo!|¡Busca el último!|Solo falta uno.|Mira bajo tus pies.|¡Revisa los arbustos!|¿Miraste en los arbustos?
hunter-escape|¡Te escapaste!|¡Sigue corriendo!|Estás a salvo por ahora.|Di que era el plan.|No respires tan fuerte.|¡Ni yo te veía!
hunter-caught|¡Te atraparon!|¡Te encontraron!|Te han pillado.|Gran escondite, sí.|Te oímos respirar.|Para la próxima, menos ruido.
archery-ten|¡Diez!|¡En el centro!|¡Diez puntos!|Pobre diana.|¿Ahora sin mirar?|¿Otra vez sin mirar?
boat-finish|¡Meta!|¡Carrera terminada!|¡Cruzaste la meta!|¡Seguimos a flote!|¿Quién trajo toalla?|¡Los peces piden revancha!
hockey-streak|¡Racha de goles!|¡Otro gol!|¡Sigue la racha!|¿Portería abierta?|Que cierren la puerta.|¿Quién dejó eso abierto?
tennis-rally|¡Gran intercambio!|¡Qué peloteo!|¡Qué ida y vuelta!|Me duele el cuello.|¿Piensan parar?|¿Paramos a comer?
football-streak|¡Otro gol!|¡Vaya racha!|¡Sigue marcando!|¿Descansa el portero?|¿Dónde está el portero?|¡La red pide descanso!
hoops-streak|¡Otra canasta!|¡En racha!|¡Sigue encestando!|¿Te debe dinero el aro?|Guarda una para mañana.|¿El aro te conoce?
darts-streak|¡Buena puntería!|¡Qué precisión!|¡Otro acierto!|¿Practicas a escondidas?|¿Quién te dejó calentar?|¿Trajiste una regla?
beat-streak|¡Buen ritmo!|¡Sigue así!|¡Al compás!|¡La pista es tuya!|Ya vimos los pasos.|¡Deja bailar al resto!
`),
fr:script(`
ludo-six|Six !|On relance !|À toi de rejouer !|Un six au dé !|Ah, te voilà !|Fais semblant d’être surpris.|On t’a entendu !|Tu comptes le garder ?
ludo-double|Double six !|Deux de suite !|Deux fois six !|Encore un six !|Il est à qui, ce dé ?|Tiens donc.|Encore toi ?|Il te connaît, ce dé.
ludo-bust|Trois six !|Tour perdu.|Troisième six, on passe.|Au suivant !|Et voilà, tu passes !|On en voulait encore ?|Laisse jouer les autres.|Le dé fatigue.
ludo-win|Victoire !|Les quatre sont rentrés !|C’est gagné !|Le quatrième est rentré.|Appelez la sécurité !|C’est ta tournée.|On signe des autographes ?|Qui veut sa revanche ?
ludo-capture|Prise !|Retour au départ.|Pion pris !|Retour à la base !|Ton taxi est là !|Bon voyage !|Fais tes valises !|Terminus, tout le monde descend !
ludo-reverse|Prise arrière !|Prise en reculant !|Prise par derrière !|En marche arrière !|Et le rétroviseur ?|Même en marche arrière !|Sans prévenir ?|Et les freins ?
ludo-sidekick|Prise de côté !|Sur le flanc !|Sur le côté !|Prise de flanc !|On change de voie ?|Par la petite porte !|Le clignotant, alors ?|Par là aussi ?
ludo-close|Si près !|Juste à l’entrée !|Presque arrivé !|Tout près du but.|Tu avais déjà les clés.|Ça sentait le dîner.|La porte était ouverte !|La table était mise.
ludo-block|Barrage !|Passage fermé.|Route barrée !|Impossible de passer.|Reviens demain.|Tu as pris un sandwich ?|Quel bouchon !|Prévois un bon livre.
ludo-home|À l’abri !|Le pion est rentré.|Pion sauvé !|Un pion de plus à la maison.|Tu as retrouvé l’adresse !|Belle balade ?|Tu as trouvé l’adresse !|Tu as fait un détour ?
ludo-last|Encore un !|Dernier pion !|Encore un pion !|Trois à la maison.|Pas de pression.|Ne t’endors pas.|Tu vois le bout ?|Pas si vite !
oware-chain|Prises en série !|Belle récolte !|Plusieurs prises !|Laisse-nous une graine.|Tu prends aussi le plateau ?|Il te faut un autre bol ?
chess-mate|Échec et mat.|C’est mat.|Le roi est coincé.|Tu l’as vu venir ?|Un taxi pour le roi !|Plus de cases, chef.
chess-promotion|Promotion !|Le pion est promu.|Le pion se transforme.|Il avait de l’ambition.|Quelle carrière !|Déjà chef ?
dame-chain|Prises multiples !|Encore une prise !|Sauts en série !|Laisse-lui un pion !|Tout doit disparaître ?|Tu es pressé ?
dominoes-last|Un domino !|Il n’en reste qu’un !|Dernier domino.|Ça transpire déjà ?|La main est légère.|On te le garde ?
dots-chain|Plusieurs cases !|Et encore une !|Les cases s’enchaînent.|Les loyers montent.|Toute la rue est à toi ?|Tu loues à combien ?
pool-pot|Dans la poche !|Bille empochée !|Ça rentre !|C’était voulu, hein ?|Comme prévu, paraît-il.|Tu avais répété ça ?
bowling-strike|Strike !|Les dix !|Dix d’un coup !|Les pauvres quilles !|Même pas une debout ?|Tu leur en voulais ?
bowling-double|Deux strikes !|Doublé !|Deux à la suite !|On a compris.|Garde quelques quilles.|Tu as ta propre piste ?
bowling-turkey|Trois strikes !|Trois de suite !|Trois d’affilée !|La piste demande une pause.|Qui a invité le pro ?|On vérifie les chaussures ?
bowling-spare|Spare !|Toutes à terre !|Plus une debout !|Beau sauvetage !|Il fallait deux essais.|Tu es revenu les chercher !
golf-close|Tout près !|Au bord du trou.|Ça frôle le trou.|Presque, ça compte ?|Il faut encore putter.|Le trou a dit non.
golf-in|Dedans !|Dans le trou !|La balle tombe.|On respire enfin.|Ah, il était là !|Elle t’écoute enfin.
kart-finish|Arrivée !|Drapeau à damier !|Ligne franchie !|Tu as des freins ?|Direction le garage.|Qui paie les pneus ?
maze-finish|Sortie !|Tu as réussi !|Sortie trouvée !|On allait lancer les secours.|Enfin de retour !|Belle balade ?
pilolo-last|Un bâton !|Cherche le dernier !|Encore un à trouver.|Regarde sous tes pieds.|Secoue les buissons !|Même sous tes pieds ?
hunter-escape|Tu as semé la bête !|Continue !|À l’abri pour l’instant.|Dis que c’était prévu.|Respire moins fort.|Même moi, je t’ai perdu.
hunter-caught|Attrapé !|Fin de la fuite.|On t’a trouvé.|Super, la cachette.|On t’entendait respirer.|Moins de bruit la prochaine fois.
archery-ten|Dix points !|En plein centre !|En plein dans le mille !|Pauvre cible.|Les yeux fermés, maintenant ?|On remet ça ?
boat-finish|Arrivée !|Course terminée !|Ligne passée !|On flotte encore !|Qui a une serviette ?|Les poissons veulent leur revanche.
hockey-streak|Encore un but !|Belle série !|La série continue !|C’est portes ouvertes ?|Fermez la porte !|Qui a laissé ouvert ?
tennis-rally|Quel échange !|Ça continue !|Quel aller-retour !|J’ai mal au cou.|Vous comptez arrêter ?|On fait une pause ?
football-streak|But sur but !|Encore un !|Ça marque encore !|Le gardien est en pause ?|Où est le gardien ?|Le filet demande une pause.
hoops-streak|Encore un panier !|Belle série !|Ça rentre encore !|Ce panier te doit de l’argent ?|Gardes-en pour demain.|Tu connais le panier ?
darts-streak|Quelle précision !|En pleine forme !|Encore en plein dedans !|Tu t’entraînes en secret ?|Qui t’a laissé t’échauffer ?|Tu as pris une règle ?
beat-streak|Bon rythme !|Garde le tempo !|Bien en cadence !|La piste est à toi !|On a vu tes pas.|Laisse danser les autres !
`),
pt:script(`
ludo-six|Seis!|Jogue de novo!|Mais uma jogada!|Saiu seis!|Olha quem apareceu!|Finge surpresa.|Deu pra ouvir daqui!|Vai ficar com o dado?
ludo-double|Duas vezes seis!|Dois seguidos!|Seis de novo!|Outra vez seis!|De quem é esse dado?|Que coincidência!|Você outra vez?|Esse dado te conhece.
ludo-bust|Três vezes seis!|Perdeu a vez.|Terceiro seis, acabou.|Próximo jogador.|Já deu por hoje.|Queria mais, né?|Deixa o pessoal jogar.|O dado cansou.
ludo-win|Vitória!|As quatro em casa!|Ganhou!|Entrou a última!|Chamem a segurança!|Hoje você paga.|Vai dar autógrafo?|Quem quer revanche?
ludo-capture|Captura!|Volte ao início.|Peça capturada!|De volta à base.|Seu táxi chegou!|Boa viagem de volta!|Pode fazer as malas!|Ponto final, pode descer.
ludo-reverse|Captura de ré!|Pegou por trás!|Captura por trás!|De marcha a ré!|Cadê o retrovisor?|Até de ré, hein?|Sem avisar?|Cadê o freio?
ludo-sidekick|Captura lateral!|Pegou de lado!|Pelo lado!|Veio pela lateral!|Mudou de faixa, foi?|Pela porta lateral!|E a seta?|Por aí também?
ludo-close|Quase!|Bem na entrada!|Quase em casa!|Faltava tão pouco.|Já dava pra sentir o cheiro da janta.|A chave já estava na mão.|Já tinha a chave na mão!|A mesa já estava posta.
ludo-block|Bloqueio!|Passagem fechada.|Caminho fechado.|Ninguém passa.|Volte amanhã.|Trouxe lanche?|Que trânsito!|Melhor sentar.
ludo-home|Em casa!|Peça a salvo.|Chegou em casa!|Mais uma a salvo.|Achou o endereço!|Gostou do passeio?|Até que chegou!|Foi pelo caminho mais longo?
ludo-last|Falta uma!|Última peça!|Só mais uma.|Três em casa.|Sem pressão, viu?|Não dorme agora!|Tá vendo a chegada?|Nada de comemorar ainda.
oware-chain|Várias capturas!|Bela colheita!|Capturas em série!|Deixa uma semente!|Vai levar o tabuleiro?|Quer outra tigela?
chess-mate|Xeque-mate.|É mate.|O rei não tem saída.|Quem viu essa chegando?|Um táxi pro rei!|Acabaram as casas, chefe.
chess-promotion|Promoção!|Peão promovido!|Peão na última fileira.|Esse peão tinha planos.|Subiu na vida!|Já virou chefe?
dame-chain|Captura em série!|Mais um salto!|Saltos em sequência!|Deixa uma peça!|É liquidação?|Que pressa!
dominoes-last|Uma peça!|Só falta uma!|Último dominó.|Tá suando já?|Que mão leve!|Mão leve, hein?
dots-chain|Vários quadrados!|Mais um quadrado!|Caixas em sequência!|O aluguel subiu.|Comprou a rua toda?|Quanto sai o aluguel?
pool-pot|Caiu!|Na caçapa!|Bola encaçapada!|Foi de propósito, né?|Tudo planejado, sei.|Ensaiou até a pose?
bowling-strike|Strike!|Os dez!|Dez de uma vez!|Os pinos tinham família!|Nem um de pé?|Coitados dos pinos!
bowling-double|Dois strikes!|Dois seguidos!|Dois em sequência!|Já entendemos.|Deixa uns pinos aí.|A pista é sua?
bowling-turkey|Três strikes!|Três seguidos!|Três de uma vez!|Dá um descanso pra pista!|Quem chamou o profissional?|Vamos conferir o sapato?
bowling-spare|Spare!|Derrubou todos!|Não sobrou nenhum!|Salvou, hein?|Na segunda deu.|Voltou pra buscar o resto!
golf-close|Quase lá!|Perto do buraco.|Quase entrou.|Quase vale?|Ainda falta uma.|O buraco disse não.
golf-in|Entrou!|No buraco!|Caiu a bola!|Dá pra respirar.|Achou o buraco!|Até que ela obedeceu.
kart-finish|Chegada!|Bandeirada!|Cruzou a linha!|Cadê o freio?|Agora é oficina.|Quem paga os pneus?
maze-finish|Saída!|Você conseguiu!|Achou a saída!|Já íamos te buscar.|Voltou à civilização!|Gostou do passeio?
pilolo-last|Falta um palito!|Ache o último!|Falta só um.|Olha nos seus pés.|Já viu no arbusto?|Olhou nos arbustos?
hunter-escape|Escapou!|Continue correndo!|A salvo por enquanto.|Diz que foi de propósito.|Respira mais baixo.|Até eu te perdi.
hunter-caught|Pegou!|Fim da fuga.|Você foi pego.|Ótimo esconderijo, hein?|Ouvi sua respiração.|Da próxima vez, menos barulho.
archery-ten|Dez pontos!|Bem no centro!|No centro!|Coitado do alvo.|Agora de olhos fechados?|Dá pra repetir?
boat-finish|Chegada!|Corrida concluída!|Chegou ao fim!|Ainda estamos boiando!|Trouxe toalha?|Os peixes querem revanche.
hockey-streak|Outro gol!|Que sequência!|Continua marcando!|Tá aberto hoje?|Fecha a porta!|Quem deixou aberto?
tennis-rally|Que troca de bolas!|Ninguém cede!|Bola pra lá e pra cá!|Meu pescoço dói.|Vão parar quando?|Pausa pra água?
football-streak|Gol atrás de gol!|Mais um!|Mais um gol!|O goleiro tá de folga?|Cadê o goleiro?|A rede pede uma pausa.
hoops-streak|Outra cesta!|Que sequência!|Caiu mais uma!|Esse aro te deve dinheiro?|Guarda uma pra amanhã.|Conhece o aro?
darts-streak|Boa mira!|Que precisão!|Acertou outra!|Treinou escondido?|Quem deixou você aquecer?|Trouxe uma régua?
beat-streak|Bom ritmo!|Continue assim!|No compasso!|A pista é sua!|Já vimos esses passos.|Deixa o pessoal dançar!
`),
de:script(`
ludo-six|Sechs!|Noch mal würfeln!|Noch ein Wurf!|Eine Sechs!|Da ist sie ja!|Tu wenigstens überrascht.|Das hört man bis hier!|Gibst du den Würfel wieder her?
ludo-double|Doppelsechs!|Zweimal sechs!|Schon wieder sechs!|Zwei hintereinander!|Wem gehört der Würfel?|Was für ein Zufall.|Du schon wieder?|Der Würfel kennt dich.
ludo-bust|Drei Sechsen!|Zug vorbei.|Dritte Sechs. Weiter geht’s.|Der Nächste ist dran.|Schluss mit lustig.|Noch eine gewünscht?|Lass die anderen auch mal.|Der Würfel ist müde.
ludo-win|Gewonnen!|Alle vier im Ziel!|Sieg!|Die vierte ist drin!|Holt den Sicherheitsdienst!|Du gibst einen aus.|Gibt’s Autogramme?|Wer will die Revanche?
ludo-capture|Geschlagen!|Zurück zum Start.|Figur raus!|Ab zum Start.|Dein Taxi ist da!|Gute Heimreise!|Koffer packen!|Endstation, alle aussteigen!
ludo-reverse|Rückwärtstreffer!|Rückwärts geschlagen!|Von hinten erwischt!|Zurück und getroffen!|Wo ist der Rückspiegel?|Sogar im Rückwärtsgang!|Ohne Vorwarnung?|Und die Bremse?
ludo-sidekick|Seitentreffer!|Von der Seite!|Seitlich geschlagen!|Von der Seite erwischt!|Spur gewechselt, was?|Durch die Seitentür!|Blinken vergessen?|Auch noch von da?
ludo-close|So knapp!|Direkt vorm Ziel!|Fast zu Hause!|Ein Schritt fehlte.|Der Schlüssel steckte schon.|Du warst fast zu Hause!|Das Essen stand schon bereit.|Die Tür war schon offen!
ludo-block|Blockade!|Weg gesperrt.|Kein Durchkommen.|Hier ist zu.|Versuch’s morgen.|Hast du Proviant dabei?|Was für ein Stau!|Nimm dir einen Stuhl.
ludo-home|Im Ziel!|Sicher angekommen.|Eine mehr im Ziel.|Angekommen!|Adresse gefunden!|Schöner Ausflug?|Endlich da!|Den Umweg genommen?
ludo-last|Noch eine!|Die letzte Figur!|Drei sind drin.|Eine fehlt noch.|Bloß kein Druck.|Nicht einschlafen!|Ziel schon in Sicht?|Noch nicht feiern!
oware-chain|Mehrfachfang!|Reiche Ernte!|Mehrere Mulden geleert!|Lass uns ein Korn übrig.|Nimm doch gleich das Brett!|Noch eine Schüssel?
chess-mate|Schachmatt.|Das ist matt.|Der König sitzt fest.|Wer hat das kommen sehen?|Ein Taxi für den König!|Keine Felder mehr, Chef.
chess-promotion|Umwandlung!|Bauer umgewandelt.|Der Bauer ist durch.|Der hatte große Pläne.|Steile Karriere!|Schon befördert?
dame-chain|Mehrfachsprung!|Noch ein Sprung!|Sprungserie!|Lass einen Stein übrig!|Alles muss raus?|Ganz schön eilig!
dominoes-last|Ein Stein!|Noch ein Stein!|Letzter Dominostein.|Schon nervös?|Leichtes Gepäck.|Noch was im Ärmel?
dots-chain|Mehrere Kästchen!|Eins nach dem anderen!|Eine ganze Reihe!|Die Miete steigt.|Gehört dir die Straße?|Vermietest du auch?
pool-pot|Versenkt!|Sauber gelocht!|Die Kugel fällt!|War Absicht, oder?|Genau wie geplant. Klar.|Die Tasche hat gewartet.
bowling-strike|Strike!|Alle zehn!|Zehn auf einmal!|Die hatten Familien!|Keiner mehr übrig?|Die armen Pins!
bowling-double|Zwei Strikes!|Doppeltreffer!|Zwei in Folge!|Wir haben’s verstanden.|Lass ein paar stehen.|Ist das deine Bahn?
bowling-turkey|Drei Strikes!|Drei in Folge!|Dritter Strike!|Die Bahn braucht Pause.|Wer hat den Profi eingeladen?|Zeig mal deine Schuhe.
bowling-spare|Spare!|Alle abgeräumt!|Keiner steht mehr!|Gerade noch gerettet!|Zweiter Versuch zählt.|Noch mal aufgeräumt!
golf-close|Ganz knapp!|Direkt am Loch.|Fast drin.|Zählt fast auch?|Ein Putt fehlt noch.|Das Loch hat abgelehnt.
golf-in|Drin!|Eingelocht!|Der Ball fällt.|Endlich durchatmen.|Da war das Loch!|Jetzt hört er auf dich.
kart-finish|Im Ziel!|Zielflagge!|Über die Linie!|Wo sind die Bremsen?|Ab in die Werkstatt.|Wer bezahlt die Reifen?
maze-finish|Ausgang erreicht!|Geschafft!|Raus aus dem Labyrinth!|Wir wollten dich schon suchen.|Zurück in der Zivilisation!|Schöner Spaziergang?
pilolo-last|Ein Stab fehlt!|Such den letzten!|Nur noch einer.|Schau unter deine Füße.|Schon im Busch gesucht?|Im Gebüsch geschaut?
hunter-escape|Entkommen!|Weiterlaufen!|Vorerst in Sicherheit.|Sag, das war geplant.|Atme leiser.|Sogar ich hab dich verloren.
hunter-caught|Erwischt!|Gefangen!|Geschnappt!|Tolles Versteck.|Ich hörte dich atmen.|Nächstes Mal etwas leiser.
archery-ten|Zehn Punkte!|Ins Schwarze!|Volltreffer!|Arme Zielscheibe.|Jetzt mit geschlossenen Augen?|Geht das noch mal?
boat-finish|Im Ziel!|Rennen beendet!|Ziellinie überquert!|Wir schwimmen noch!|Wer hat ein Handtuch?|Die Fische wollen Revanche.
hockey-streak|Noch ein Tor!|Torserie!|Wieder getroffen!|Tag der offenen Tür?|Macht die Tür zu!|Wer hat da aufgelassen?
tennis-rally|Langer Ballwechsel!|Keiner gibt nach!|Was für ein Ballwechsel!|Mein Nacken tut weh.|Wollt ihr mal aufhören?|Kurze Pause?
football-streak|Tor um Tor!|Was für eine Serie!|Wieder ein Tor!|Torwart in der Pause?|Wo ist der Torwart?|Das Netz braucht eine Pause.
hoops-streak|Noch ein Korb!|Treffer in Serie!|Noch ein Treffer!|Schuldet dir der Korb Geld?|Heb dir einen für morgen auf.|Kennt dich der Korb?
darts-streak|Treffsicher!|Starke Serie!|Wieder im Ziel!|Heimlich geübt?|Wer ließ dich üben?|Lineal mitgebracht?
beat-streak|Im Takt!|Weiter so!|Genau im Rhythmus!|Die Bühne gehört dir!|Wir sehen deine Schritte.|Lass die anderen tanzen!
`),
hi:script(`
ludo-six|छक्का!|फिर से फेंको!|एक और बार!|छह आया!|लो, आ गए जनाब!|थोड़ा हैरान भी हो लो।|यहाँ तक आवाज़ आई!|पासा दोगे भी?
ludo-double|दो छक्के!|लगातार दो छक्के!|दो बार छह!|एक और छक्का!|ये पासा किसका है?|वाह, क्या संयोग है!|फिर तुम?|पासा जानता है तुम्हें।
ludo-bust|तीन छक्के!|चाल गई।|तीसरा छक्का, बारी खत्म।|अब अगले की चाल।|बस, बहुत हुआ।|और चाहिए था?|बाकी भी खेल लें?|पासा थक गया।
ludo-win|जीत गए!|चारों गोटियाँ घर पर!|बाज़ी जीत ली!|चौथी भी पहुँच गई!|सिक्योरिटी बुलाओ!|आज दावत तुम्हारी।|ऑटोग्राफ मिलेगा?|फिर से कौन खेलेगा?
ludo-capture|गोटी कटी!|वापस शुरुआत पर।|गोटी बाहर!|शुरुआत से चलो।|तुम्हारी टैक्सी आ गई!|आराम से जाना!|सामान बाँध लो!|आखिरी स्टॉप, उतर जाओ!
ludo-reverse|उलटी काट!|पीछे से काटा!|पीछे से वार!|वापस मुड़कर काटा!|पीछे का शीशा कहाँ है?|रिवर्स में भी!|बिना बताए?|ब्रेक कहाँ है?
ludo-sidekick|बगल से काटा!|किनारे से वार!|बगल से हमला!|बगल वाली गोटी कटी!|लेन बदल ली क्या?|बगल के रास्ते से!|इशारा तो देते!|यहाँ से भी?
ludo-close|बस ज़रा सा!|घर के दरवाज़े पर!|लगभग पहुँच गए थे!|बस एक कदम दूर।|चाबी भी निकाल ली थी।|खाने की खुशबू आ रही थी!|दरवाज़ा खुला था!|थाली लग गई थी।
ludo-block|रास्ता बंद!|नाकाबंदी!|कोई नहीं जा सकता।|आगे रास्ता बंद है।|कल आना।|खाना लाए हो?|कितना जाम है!|कुर्सी ले आओ।
ludo-home|घर पहुँची!|गोटी सुरक्षित है।|एक और घर पर!|गोटी पहुँच गई।|पता मिल गया!|कैसी रही सैर?|आखिर पहुँच ही गए!|लंबा रास्ता लिया था?
ludo-last|एक बाकी!|आखिरी गोटी!|तीन घर पर।|बस एक गोटी बची है।|कोई दबाव नहीं है।|अब सो मत जाना!|मंज़िल दिख रही है?|अभी जश्न मत मनाओ।
oware-chain|कई खाने जीते!|बढ़िया फसल!|कई बीज एक साथ!|एक बीज छोड़ दो!|बोर्ड भी ले जाओ।|एक और कटोरी चाहिए?
chess-mate|शह और मात।|मात हो गई।|राजा के पास कोई रास्ता नहीं है।|किसने सोचा था ऐसा होगा?|राजा के लिए टैक्सी बुलाओ!|खाने खत्म, बॉस।
chess-promotion|पदोन्नति!|प्यादा आगे बढ़ा!|प्यादा आखिरी कतार में।|इरादे तो बड़े थे।|क्या तरक्की है!|सीधे अफ़सर बन गए?
dame-chain|कई गोटियाँ कटीं!|एक और छलांग!|लगातार छलाँगें!|एक तो छोड़ दो!|सब बेच रहे हो क्या?|इतनी जल्दी?
dominoes-last|एक टाइल!|बस एक बची!|हाथ में एक टाइल।|पसीना आ रहा है?|हाथ हल्का लग रहा है।|हाथ अब हल्का है?
dots-chain|कई डिब्बे!|एक के बाद एक!|कई डिब्बे एक साथ!|किराया बढ़ गया।|पूरी गली खरीद ली?|किराया कितना है?
pool-pot|अंदर!|गेंद जेब में!|गेंद पॉकेट में!|जानबूझकर किया ना?|हाँ, यही प्लान था।|ये चेहरा भी अभ्यास में था?
bowling-strike|स्ट्राइक!|दसों गिर गए!|एक बार में दस!|उनके भी परिवार थे!|एक भी नहीं छोड़ा?|बेचारे पिन!
bowling-double|दो स्ट्राइक!|लगातार दो!|लगातार दो स्ट्राइक!|समझ गए, भाई।|कुछ तो छोड़ दो।|लेन घर से लाए हो?
bowling-turkey|तीन स्ट्राइक!|लगातार तीन!|लगातार तीन स्ट्राइक!|लेन को आराम दो।|प्रो को किसने बुलाया?|जूते तो दिखाओ।
bowling-spare|स्पेयर!|सारे गिर गए!|सब गिर गए!|बाल बाल बचे!|दूसरी बार सही।|बाकी भी लेने आ गए!
golf-close|बहुत करीब!|छेद के पास।|बस ज़रा सा रह गया।|लगभग का अंक मिलेगा?|एक शॉट और।|गेंद ने मना कर दिया।
golf-in|अंदर!|गेंद छेद में!|गेंद गिर गई।|अब साँस ले सकते हैं।|अच्छा, यहाँ था!|अब मानी तुम्हारी बात।
kart-finish|रेस पूरी!|फिनिश लाइन पार!|लाइन पार!|ब्रेक कहाँ हैं?|अब गैराज चलो।|टायर के पैसे कौन देगा?
maze-finish|बाहर आ गए!|रास्ता मिल गया!|भूलभुलैया पार!|खोज दल भेजने वाले थे।|दुनिया में वापसी!|सैर कैसी रही?
pilolo-last|एक डंडी बाकी!|आखिरी डंडी ढूँढो!|सिर्फ़ एक डंडी बाकी।|पैरों के नीचे देखो।|झाड़ियों में देखा?|जेब में तो नहीं?
hunter-escape|बच गए!|भागते रहो!|अभी के लिए सुरक्षित हो।|बोलो यही प्लान था।|धीरे साँस लो।|मुझे भी नहीं दिखे।
hunter-caught|पकड़े गए!|खेल खत्म!|पकड़ लिया!|क्या खूब छिपे थे!|साँस सुनाई दे रही थी।|अगली बार ज़रा धीरे।
archery-ten|दस अंक!|सीधा बीच में!|पूरे दस अंक!|बेचारा निशाना।|अब आँखें बंद करके?|दोबारा कर सकते हो?
boat-finish|रेस पूरी!|मंज़िल पार!|फ़िनिश लाइन पार!|अभी तक डूबे नहीं!|तौलिया लाए हो?|मछलियाँ फिर दौड़ना चाहती हैं।
hockey-streak|एक और गोल!|लगातार गोल!|फिर गोल हुआ!|आज सबके लिए खुला है?|दरवाज़ा बंद करो!|ये खुला किसने छोड़ा?
tennis-rally|क्या रैली है!|खेल जारी है!|लंबा मुकाबला!|मेरी गर्दन दुख रही है।|कभी रुकोगे भी?|पानी पी लें?
football-streak|गोल पर गोल!|एक और गोल!|गोल पे गोल!|कीपर छुट्टी पर है?|कीपर कहाँ है?|जाल को आराम दो।
hoops-streak|एक और बास्केट!|लगातार निशाने!|फिर बास्केट!|उधार वसूल रहे हो क्या?|कल के लिए भी छोड़ो।|रिंग से दोस्ती है?
darts-streak|सटीक निशाना!|क्या लय है!|फिर निशाने पर!|चुपके से अभ्यास किया?|किसने अभ्यास करने दिया?|स्केल लाए हो?
beat-streak|सही ताल!|ऐसे ही चलते रहो!|एकदम लय में!|मंच तुम्हारा है!|हाँ, देख लिए कदम।|बाकी भी नाच लें?
`),
zh:script(`
ludo-six|六点！|再掷一次！|再来一轮！|掷出六点！|哟，总算来了！|装作惊讶一下嘛。|这下可响了！|骰子舍不得放手了？
ludo-double|连出两个六！|又是六点！|连续两次六点！|第二个六！|谁带的骰子？|还真巧啊。|怎么又是你？|骰子跟你很熟啊。
ludo-bust|三个六！|这回合结束了。|第三个六，换人。|轮到下一位了。|好戏散场。|还想再来一个？|也让别人玩玩吧。|骰子累了。
ludo-win|赢了！|四枚全到家！|拿下比赛！|第四枚也到了！|快叫保安！|今天你请客。|能签个名吗？|谁要再来一局？
ludo-capture|吃子！|回到起点。|棋子出局！|这枚得重新出发。|车到了，请上车！|一路顺风！|收拾行李吧！|终点站，请下车！
ludo-reverse|反向吃子！|向后吃子！|从后面吃掉！|回头一击！|后视镜呢？|倒车也行啊！|也不提前说一声？|刹车呢？
ludo-sidekick|侧面吃子！|从旁边出击！|侧翼出击！|从侧面拿下！|变道打灯了吗？|走侧门啊！|记得打灯啊！|这边也能来？
ludo-close|就差一点！|就在家门口！|差一步到家！|快到终点了。|钥匙都掏出来了。|都闻到饭香了。|门都开了！|饭都摆好了。
ludo-block|封路！|前方封锁！|此路不通！|谁也过不去。|明天再来吧。|带干粮了吗？|堵成这样了？|找张椅子坐吧。
ludo-home|到家了！|安全抵达。|又到了一枚！|这枚安全了。|总算认路了！|风景不错吧？|可算到了！|绕远路了吧？
ludo-last|还剩一枚！|最后一枚！|三枚到家！|还差最后一个。|别紧张啊。|可别睡着了！|看见终点了吧？|先别急着庆祝。
oware-chain|连续收获！|大丰收！|连收好几格！|留一颗吧！|棋盘也带走吧。|再给你拿个碗？
chess-mate|将死！|绝杀！|国王无路可走了。|谁能想到这一步？|给国王叫辆车吧！|没格子了，老板。
chess-promotion|升变！|小兵升变！|兵到底线了。|这小兵有想法。|升职真快！|这就当上领导了？
dame-chain|连续跳吃！|又吃一枚！|连跳得手！|给人留一枚吧！|清仓大甩卖？|这么赶时间？
dominoes-last|还剩一张！|最后一张！|手里只剩一张。|手心出汗了吧？|手里挺轻啊。|还有藏起来的吗？
dots-chain|连占多格！|又占一格！|一连拿下好几格！|房租要涨了。|整条街都是你的？|房租怎么收？
pool-pot|进袋！|好球！|球落袋了！|故意的吧？|对，计划之中。|连表情都练过吧？
bowling-strike|全中！|十瓶全倒！|一球全倒！|球瓶也有家人啊！|一个也不留？|球瓶太难了！
bowling-double|连续两次全中！|二连击！|又一个全中！|知道你厉害了。|留几个吧。|这是你家的球道？
bowling-turkey|连续三次全中！|三连击！|第三次全中！|让球道歇歇吧！|谁请来的高手？|鞋子借我看看。
bowling-spare|补中！|全倒了！|全部补倒！|好险啊！|第二次也算。|还专门回来一趟？
golf-close|就差一点！|紧贴洞口。|差点进洞。|差一点算吗？|还得再推一杆。|洞口说下次吧。
golf-in|进洞！|球进了！|这一洞完成了。|终于能喘气了。|原来洞在这儿！|总算听话了。
kart-finish|冲线！|方格旗挥起来了！|冲过终点线！|刹车呢？|去修车吧。|轮胎钱谁出？
maze-finish|找到出口了！|成功出迷宫！|走出迷宫了！|差点派人去找你。|欢迎回到人间！|散步还愉快吗？
pilolo-last|还剩一根！|找到最后一根！|只差最后一根。|看看脚底下。|草丛找过了吗？|草丛里看了没？
hunter-escape|甩掉了！|继续跑！|暂时安全了。|就说你是故意的。|呼吸轻点。|连我都跟丢了。
hunter-caught|被抓了！|无处可逃！|被抓住了！|藏得真好啊。|听到你喘气了。|下次小声点。
archery-ten|十环！|正中靶心！|满分！|可怜的靶子。|闭眼试试？|还能再来一次吗？
boat-finish|冲过终点！|比赛结束！|冲线成功！|居然没沉！|带毛巾了吗？|鱼儿还想再比一次。
hockey-streak|又进一球！|连续得分！|又得一分！|今天大门敞开？|快关门！|谁忘了关门？
tennis-rally|精彩对攻！|还在继续！|来回这么多拍！|我脖子都酸了。|打算打到几点？|能喝口水吗？
football-streak|连连进球！|又进一球！|这球也进了！|守门员休假了？|门将去哪了？|球网想休息了。
hoops-streak|又进了！|手感火热！|又投进了！|篮筐欠你钱吗？|留一个给明天吧。|篮筐认识你吧？
darts-streak|精准命中！|手感真好！|再次命中！|偷偷练过吧？|谁让你热身的？|你带尺子了？
beat-streak|节奏正好！|保持节拍！|节拍踩得准！|舞台归你了！|看到你的舞步了。|也让别人跳跳吧。
`),
};

// A host can also react to a game being watched from the street. Use the
// same language and cast as the seated player's calls, even with no recording.
export const parkCalls={
en:script(`
start|Here we go!|The game begins.|First move.|And we’re off!|Pull up a chair.|All eyes on you.|Who’s keeping score?|I’m just here to watch.
finish|Game over.|Well played!|That settles it.|Match complete.|Somebody wants a rematch.|Who’s telling the story?|Shake hands, please.|Now explain that last move.
draw|It’s a draw.|All square.|Level at the end.|Nothing between them.|So we’re doing this again?|Nobody’s buying lunch.|So who gets the chair?|Rematch it is, then.
check|Check!|The king is in check.|The king’s under threat.|Check on the board.|Your Majesty, move!|Trouble at the palace.|Your ride is outside, Majesty.|Somebody guard that king.
capture|A capture!|Piece taken.|Off the board.|That piece is gone.|Did you need that one?|Gone before lunch.|One less mouth to feed.|No goodbye?
setback|Back to the yard.|Back to the start.|Sent back.|Starting over.|Chale, your bus is here.|Oya, back home!|Forgot something at home?|Back you go, boss.
maze|They made it out!|Exit reached.|They found the way!|Through the maze.|Cancel the search party!|Still got the map?|Someone tell the map.|We were getting worried.
pilolo|Last stick found!|Bring the sticks back!|That’s the full set.|All sticks collected.|Check your pockets.|Now find your way back.|Count them twice, boss.|Finally, I can sit down.
seek|Time’s up!|The hunt is over.|The search is done.|End of the hunt.|You can breathe now.|Come out, we’re done.|You can stop holding your breath.|Can we turn the lights on?
`),
es:script(`
start|¡Empezamos!|¡Comienza la partida!|¡Primera jugada!|Trae una silla.|Todos te miran.|¿Quién lleva la cuenta?
finish|Fin de la partida.|¡Bien jugado!|Partida terminada.|Alguien quiere revancha.|¿Quién lo va a contar?|Ahora explica esa jugada.
draw|Empate.|Quedaron iguales.|Todo igualado.|¿Otra vez?|Nadie invita hoy.|Pues toca repetir.
check|¡Jaque!|Rey en jaque.|¡Rey en peligro!|¡Muévase, majestad!|Problemas en palacio.|¡Que alguien proteja al rey!
capture|¡Captura!|Pieza capturada.|¡Una pieza menos!|¿La necesitabas?|Esa ya se fue.|¿Sin despedirte?
setback|Vuelta al inicio.|Regresa a la salida.|Vuelta a la salida.|Tu autobús llegó.|¡A casa!|¿Olvidaste algo?
maze|¡Salieron!|Salida alcanzada.|¡Encontraron la salida!|¡Cancelen la búsqueda!|¿Tienes el mapa?|¿Tan largo era el camino?
pilolo|¡Último palo encontrado!|¡Lleva los palos de vuelta!|¡Ya están todos!|Revisa los bolsillos.|Ahora busca el camino de vuelta.|Cuéntalos otra vez.
seek|¡Tiempo!|Terminó la caza.|Fin de la búsqueda.|Ya puedes respirar.|Sal, ya acabó.|Ya puedes salir.
`),
fr:script(`
start|C’est parti !|La partie commence.|Premier coup !|Prends une chaise.|Tout le monde te regarde.|Qui compte les points ?
finish|Partie terminée.|Bien joué !|C’est terminé.|On veut la revanche !|Qui va raconter ça ?|Explique ce dernier coup.
draw|Égalité.|Match nul.|À égalité.|On recommence ?|Personne ne paie sa tournée.|On remet ça ?
check|Échec !|Le roi est en échec.|Le roi est menacé.|Bougez, Majesté !|Panique au palais.|Protégez le roi !
capture|Prise !|Pièce prise.|Une pièce de moins.|Tu en avais besoin ?|Déjà partie !|Même pas au revoir ?
setback|Retour au départ.|Retour à la base.|Retour à la case départ.|Ton bus est là.|À la maison !|Un oubli à la maison ?
maze|Ils sont sortis !|Sortie atteinte.|Ils ont trouvé la sortie !|Annulez les recherches !|Tu as encore le plan ?|Quel détour !
pilolo|Dernier bâton trouvé !|Rapportez les bâtons !|Ils sont tous là !|Vérifie tes poches.|Retrouve le chemin maintenant.|Recompte un peu.
seek|Temps écoulé !|Fin de la chasse.|Fin de la recherche.|Tu peux respirer.|Sors, c’est fini.|Tu peux sortir.
`),
pt:script(`
start|Vamos começar!|Começou a partida.|Primeira jogada!|Puxa uma cadeira.|Todo mundo de olho.|Quem marca os pontos?
finish|Fim da partida.|Bom jogo!|Partida encerrada.|Alguém quer revanche.|Quem vai contar essa?|Explica essa última.
draw|Empate.|Tudo igual.|Placar igual.|Outra vez?|Ninguém paga o almoço.|Vai ter que repetir.
check|Xeque!|Rei em xeque.|Rei ameaçado!|Mexe aí, majestade!|Confusão no palácio.|Protejam o rei!
capture|Captura!|Peça capturada.|Uma peça a menos.|Precisava dessa?|Essa já era.|Nem deu tchau?
setback|Volte ao início.|De volta à base.|Volta ao começo.|Seu ônibus chegou.|Pra casa!|Esqueceu alguma coisa?
maze|Conseguiram sair!|Saída alcançada.|Acharam a saída!|Cancela a busca!|Ainda tem o mapa?|Que volta!
pilolo|Último palito encontrado!|Traga os palitos de volta!|Estão todos aqui!|Confere os bolsos.|Agora acha a volta.|Conta de novo.
seek|Acabou o tempo!|Fim da caça.|Fim da busca.|Pode respirar.|Pode sair, acabou.|Pode sair agora.
`),
de:script(`
start|Los geht’s!|Spielbeginn.|Erster Zug!|Hol dir einen Stuhl.|Alle schauen zu.|Wer zählt mit?
finish|Spielende.|Gut gespielt!|Partie beendet.|Da will jemand Revanche.|Wer erzählt das jetzt?|Erklär uns den letzten Zug.
draw|Unentschieden.|Gleichstand.|Gleichauf.|Noch eine Runde?|Heute zahlt keiner.|Also noch mal.
check|Schach!|Der König steht im Schach.|Der König in Gefahr!|Bewegung, Majestät!|Ärger im Palast.|Beschützt den König!
capture|Geschlagen!|Figur geschlagen.|Eine Figur weniger.|Brauchtest du die noch?|Schon weg!|Ganz ohne Abschied?
setback|Zurück zum Start.|Ab ins Haus.|Zurück auf Anfang.|Dein Bus ist da.|Ab nach Hause!|Was vergessen?
maze|Sie sind draußen!|Ausgang erreicht.|Sie sind durch!|Sucht nicht weiter!|Noch eine Karte dabei?|Was für ein Umweg!
pilolo|Letzter Stab gefunden!|Stäbe zurückbringen!|Alle gefunden!|Schau in deine Taschen.|Jetzt den Rückweg finden.|Zähl noch mal nach.
seek|Zeit um!|Jagd vorbei.|Suche beendet.|Du kannst wieder atmen.|Komm raus, es ist vorbei.|Du kannst rauskommen.
`),
hi:script(`
start|चलिए शुरू करें!|खेल शुरू!|पहली चाल!|कुर्सी खींच लो।|सब देख रहे हैं।|गिन कौन रहा है?
finish|खेल खत्म।|अच्छा खेले!|बाज़ी खत्म।|कोई फिर से खेलेगा।|कहानी कौन सुनाएगा?|आखिरी चाल समझाओ।
draw|बराबरी।|मैच ड्रॉ।|दोनों बराबर।|फिर से खेलें?|दावत बच गई।|फिर से हो जाए?
check|शह!|राजा को शह!|राजा खतरे में!|हिलिए महाराज!|महल में खलबली।|राजा को बचाओ!
capture|मोहरा गया!|मोहरा कटा!|एक मोहरा कम।|इसकी ज़रूरत थी?|ये भी गया।|अलविदा भी नहीं?
setback|वापस शुरुआत पर।|फिर से शुरू।|फिर शुरुआत से।|बस आ गई।|घर चलो!|कुछ भूल गए थे?
maze|बाहर आ गए!|निकास मिल गया!|रास्ता मिल गया!|खोज बंद करो!|नक्शा अभी भी है?|कितना घूमे!
pilolo|आखिरी डंडी मिली!|डंडियाँ वापस लाओ!|सारी डंडियाँ मिल गईं!|जेब देख लो।|अब वापसी का रास्ता ढूँढो।|फिर से गिन लो।
seek|समय खत्म!|तलाश खत्म!|खोज खत्म।|अब साँस लो।|बाहर आ जाओ।|अब बाहर आ जाओ।
`),
zh:script(`
start|开始了！|比赛开始！|第一步！|搬个椅子来。|大家都看着呢。|谁来记分？
finish|比赛结束。|打得好！|本局结束。|有人想再来一局。|这事谁来讲？|讲讲最后那一步吧。
draw|平局。|双方战平。|打成平手。|还得再来一局？|今天没人请客。|看来还得再来。
check|将军！|王被将军！|王有危险！|陛下，该动了！|宫里出事了。|快来护驾！
capture|吃子！|棋子被吃了。|又少了一枚。|你还要这枚吗？|这就没了！|招呼都不打？
setback|回到起点。|返回基地。|重新出发。|你的车来了。|回家吧！|忘带东西了？
maze|出来了！|到达出口！|找到出口了！|不用再找人了！|地图还在吗？|绕了好大一圈！
pilolo|最后一根找到了！|把木棍带回来！|全找齐了！|检查一下口袋。|现在找回去的路吧。|再数一次吧。
seek|时间到！|追捕结束！|搜索结束。|可以喘气了。|出来吧，结束了。|现在可以出来了。
`),
};
