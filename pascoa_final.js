/*************************************************
 * 🐣 VanBerto's — Missão Páscoa  (v4 — edição final)
 * Professora: Vanda Várzea
 *
 * Novidades v4:
 * - Nome do aluno pedido no início → aparece nos resultados
 * - 3 opções de resposta em vez de 2 (mais desafiante)
 * - Resposta certa mostrada com explicação curta após responder
 * - Flash vermelho no ecrã ao perder uma vida
 * - Animação de vitória ao completar nível (salto + giro + partículas)
 * - Chuva de ovos no ecrã final de vitória
 * - Estrelas de bónus por completar nível sem perder vidas
 * - Sombra nos itens do chão
 * - Porta abre com animação ao acertar a pergunta
 * - Botão "Recomeçar do zero" separado do "Reiniciar nível"
 * - Modo Apresentação (esconde HUD lateral, cursor oculto)
 *************************************************/

window.addEventListener("DOMContentLoaded", () => {

  // ===== DOM =====
  const startOverlay   = document.getElementById("startOverlay");
  const howOverlay     = document.getElementById("howOverlay");
  const quizOverlay    = document.getElementById("quizOverlay");
  const historyOverlay = document.getElementById("historyOverlay");
  const historyText    = document.getElementById("historyText");
  const btnHistory     = document.getElementById("btnHistory");
  const quizQuestion   = document.getElementById("quizQuestion");
  const quizAnswers    = document.getElementById("quizAnswers");
  const quizFeedback   = document.getElementById("quizFeedback");
  const quizExplanation= document.getElementById("quizExplanation");
  const btnCloseQuiz   = document.getElementById("btnCloseQuiz");
  const btnStart       = document.getElementById("btnStart");
  const btnHow         = document.getElementById("btnHow");
  const btnCloseHow    = document.getElementById("btnCloseHow");
  const btnMute        = document.getElementById("btnMute");
  const btnPause       = document.getElementById("btnPause");
  const btnRestart     = document.getElementById("btnRestartLevel");
  const btnRestartGame = document.getElementById("btnRestartGame");
  const btnPresent     = document.getElementById("btnPresent");
  const playerNameInput= document.getElementById("playerName");

  // Flash vermelho + estrelas de bónus (injectados no body)
  const hitFlash   = document.createElement("div"); hitFlash.id   = "hitFlash";   document.body.appendChild(hitFlash);
  const bonusStars = document.createElement("div"); bonusStars.id = "bonusStars"; document.body.appendChild(bonusStars);

  let playerName = "";
  let presentationMode = false;

  // ===== Áudio (suave) =====
  let audioCtx = null;
  let muted = false;
  let highContrast = false;

  function ensureAudio() {
    if (muted) return;
    if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    if (audioCtx.state === "suspended") audioCtx.resume();
  }

  function beep({ freq = 440, dur = 0.08, type = "square", vol = 0.06, slideTo = null }) {
    if (muted) return;
    if (!audioCtx) return;
    const t0 = audioCtx.currentTime;
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(1, slideTo), t0 + dur);
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.exponentialRampToValueAtTime(vol, t0 + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  const SFX = {
    jump()  { beep({ freq: 520, dur: 0.08, type: "square",   vol: 0.06,  slideTo: 660  }); },
    coin()  { beep({ freq: 900, dur: 0.06, type: "square",   vol: 0.055, slideTo: 1400 }); },
    hit()   { beep({ freq: 200, dur: 0.12, type: "sawtooth", vol: 0.045, slideTo: 95   }); },
    door()  { beep({ freq: 660, dur: 0.10, type: "triangle", vol: 0.055, slideTo: 990  }); },
    power() { beep({ freq: 330, dur: 0.10, type: "square",   vol: 0.055, slideTo: 880  }); },
    life()  { beep({ freq: 740, dur: 0.07, type: "triangle", vol: 0.055, slideTo: 1040 }); },
    win() {
      beep({ freq: 523, dur: 0.07, type: "square", vol: 0.055, slideTo: 659 });
      setTimeout(() => beep({ freq: 659, dur: 0.07, type: "square", vol: 0.055, slideTo: 784  }), 90);
      setTimeout(() => beep({ freq: 784, dur: 0.10, type: "square", vol: 0.055, slideTo: 1046 }), 180);
    },
    finalWin() {
      const notes = [523, 659, 784, 1046, 988, 784, 1046, 1318];
      notes.forEach((n, i) => setTimeout(() =>
        beep({ freq: n, dur: i < 3 ? 0.08 : 0.10, type: "square", vol: 0.055, slideTo: n * 1.12 }), i * 95));
      setTimeout(() => beep({ freq: 1568, dur: 0.14, type: "triangle", vol: 0.055, slideTo: 1760 }), notes.length * 95 + 80);
    }
  };

  // ===== Guardar / carregar =====
  const SAVE_KEY = "vanbertosPascoa_final";
  function saveGame() {
    try { localStorage.setItem(SAVE_KEY, JSON.stringify({ muted, highContrast, currentLevel, score, lives })); } catch {}
  }
  function loadGame() {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (!raw) return;
      const d = JSON.parse(raw);
      if (typeof d.muted === "boolean") muted = d.muted;
      if (typeof d.highContrast === "boolean") highContrast = d.highContrast;
      document.body.classList.toggle("high-contrast", !!highContrast);
    } catch {}
  }

  // ===== Elogios =====
  const PRAISE_MESSAGES = [
    "🌸 Excelente!", "🐣 Muito bem!", "🥚 Boa apanhada!",
    "🌷 Continua assim!", "🌼 Fantástico!", "⭐ Brilhante!"
  ];
  function pickPraise() {
    return PRAISE_MESSAGES[Math.floor(Math.random() * PRAISE_MESSAGES.length)];
  }

  function showFloat(scene, x, y, msg, color = "#14532d") {
    const t = scene.add.text(x, y, msg, {
      fontSize: "26px", fontStyle: "900", color,
      stroke: "#ffffff", strokeThickness: 6
    }).setOrigin(0.5).setDepth(999);
    scene.tweens.add({ targets: t, y: y - 44, alpha: 0, duration: 620,
      ease: "Sine.easeOut", onComplete: () => t.destroy() });
  }

  // ===== Quiz stats =====
  const quizStats = { total: 0, correct: 0, everWrong: false };
  const usedQuizByLevel = {};
  let lastQuizTheme = "pascoa";

  function resetQuizStats() {
    quizStats.total = 0; quizStats.correct = 0; quizStats.everWrong = false;
  }

  function pickQuizForLevel(levelIdx, theme) {
    const pool = (theme && QUIZ_BY_THEME[theme]) ? QUIZ_BY_THEME[theme] : QUIZ_BY_THEME["pascoa"];
    if (!usedQuizByLevel[levelIdx]) usedQuizByLevel[levelIdx] = new Set();
    const used = usedQuizByLevel[levelIdx];
    if (used.size >= pool.length) used.clear();
    let pick = Math.floor(Math.random() * pool.length), g = 0;
    while (used.has(pick) && g < 50) { pick = Math.floor(Math.random() * pool.length); g++; }
    used.add(pick);
    return pool[pick];
  }

  // ===== "Sabias que…?" — 15 curiosidades Páscoa (sem religião) =====
  const HISTORY = [
    "🥚 O ovo é o símbolo mais antigo da Páscoa! Há milhares de anos, os povos da Primavera decoravam ovos para celebrar o renascimento da natureza após o Inverno.",
    "🐰 O Coelho da Páscoa nasceu na Alemanha há séculos. Dizia-se que um coelho mágico chamado 'Osterhase' escondia ninhos com ovos coloridos para as crianças encontrarem.",
    "🎨 Na Ucrânia, os ovos de Páscoa decorados chamam-se 'pysanky'. São pintados com cera e corantes em padrões lindíssimos — é uma arte com mais de 2000 anos!",
    "🌷 A Páscoa é celebrada na Primavera em todo o mundo como símbolo de renovação, alegria e vida nova. Cada país tem as suas tradições únicas e especiais!",
    "🍫 Os primeiros ovos de chocolate da Páscoa surgiram na França e no Reino Unido no século XIX. Hoje são tradição em quase todo o mundo!",
    "🔔 Em França existe uma tradição muito imaginativa: conta-se que sinos mágicos 'voam' muito longe e voltam na Páscoa trazendo ovos e chocolates para as crianças!",
    "🌸 A Primavera começa por volta do dia 20 de março — o equinócio de Primavera, quando o dia e a noite têm a mesma duração em toda a Terra.",
    "🍞 Em Portugal, o Folar da Páscoa é um bolo típico feito com canela, erva-doce e ovos cozidos por cima. Cada região do país tem a sua receita especial!",
    "🌍 Na Grécia, pintam ovos de vermelho vivo na Páscoa. As famílias batem os ovos uns nos outros — quem tiver o ovo inteiro no fim tem sorte todo o ano!",
    "🐣 Em muitos países fazem-se 'caças ao ovo' onde as crianças procuram ovos escondidos no jardim. Nos EUA até a residência do Presidente organiza uma!",
    "🌱 Plantar sementes na Primavera é uma tradição que simboliza esperança e novo começo — tal como o ovo que guarda uma nova vida dentro.",
    "🕊️ A pomba branca e o cordeiro são símbolos de paz muito usados na Páscoa. O lírio branco é a flor oficial da Páscoa em muitos países.",
    "🎪 Na Suécia e na Finlândia, as crianças disfarçam-se de bruxinhas na semana da Páscoa e vão de porta em porta trocar ramos decorados com flores por doces!",
    "🌻 O girassol e o narciso amarelo são flores muito associadas à Páscoa porque florescem na Primavera e a sua cor dourada lembra os ovos pintados.",
    "🏆 Chegaste ao fim! O VanBerto's agradece a tua ajuda na Missão Páscoa. Partilha o que aprendeste com a tua família nas próximas celebrações! 🐣🌷"
  ];

  let pausedByTeacher = false;

  function showHistory(levelIndex, onDone) {
    const msg = HISTORY[levelIndex] || null;
    if (!msg) { onDone?.(); return; }
    awaitingStory = true;
    historyText.textContent = msg;
    historyOverlay.classList.remove("hidden");
    if (sceneRef) sceneRef.physics.pause();
    btnHistory.onclick = () => {
      historyOverlay.classList.add("hidden");
      awaitingStory = false;
      if (sceneRef && !pausedByTeacher && !awaitingQuiz && startOverlay.classList.contains("hidden"))
        sceneRef.physics.resume();
      onDone?.();
    };
  }

  // ===== Dicas =====
  const QUIZ_TIPS = {
    pascoa:    "A Páscoa celebra a chegada da Primavera e o renascimento da natureza!",
    ovos:      "Os ovos simbolizam vida nova. Pintá-los é uma tradição milenar!",
    coelho:    "O Coelho da Páscoa (Osterhase) nasceu na Alemanha. Esconde ovos coloridos!",
    primavera: "A Primavera começa por volta de 20 de março, com flores e dias mais longos!",
    tradicoes: "Cada país tem as suas tradições — em Portugal há o Folar da Páscoa!",
    natureza:  "Na Primavera a natureza renasce: flores crescem e animais têm os seus bebés!",
    simbolos:  "Os símbolos da Páscoa são o ovo, o coelho, o pintainho, a pomba e as flores!",
    animais:   "Na Primavera muitos animais nascem. O pintainho sai do ovo após 21 dias!",
    chocolate: "Os ovos de chocolate surgiram na Europa no século XIX. Uma tradição deliciosa!",
    portugal:  "Em Portugal, o Folar da Páscoa é o bolo típico com ovos cozidos por cima!"
  };

  // ===== 20 perguntas por tema (sem religião) =====
  const QUIZ_BY_THEME = {
    pascoa: [
      {q:"O que simboliza o ovo na Páscoa?",a:[{t:"Vida nova e renascimento.",ok:true},{t:"O fim do Inverno.",ok:false},{t:"Uma surpresa.",ok:false}],exp:"O ovo é um símbolo milenar de vida nova — guarda uma nova criatura dentro, tal como a Primavera traz vida nova à natureza!"},
      {q:"Quando é celebrada a Páscoa?",a:[{t:"Na Primavera, entre março e abril.",ok:true},{t:"No Inverno, em dezembro.",ok:false},{t:"No Verão, em julho.",ok:false}],exp:"A Páscoa celebra-se na Primavera, entre março e abril, quando a natureza renasce com flores e dias mais longos."},
      {q:"O que é o Folar da Páscoa em Portugal?",a:[{t:"Um bolo típico com ovo cozido por cima.",ok:true},{t:"Uma bebida quente de ervas.",ok:false},{t:"Um prato de bacalhau.",ok:false}],exp:"O Folar é um bolo português feito com canela e erva-doce, com ovos cozidos por cima. Cada região tem a sua receita especial!"},
      {q:"Qual é o animal mais associado à Páscoa?",a:[{t:"O coelho.",ok:true},{t:"O urso polar.",ok:false}]},
      {q:"O que é a 'caça ao ovo' de Páscoa?",a:[{t:"Crianças procuram ovos escondidos.",ok:true},{t:"Adultos correm com ovos.",ok:false}]},
      {q:"Como se chama a arte ucraniana de decorar ovos?",a:[{t:"Pysanky.",ok:true},{t:"Origami.",ok:false}]},
      {q:"Qual é a flor oficial da Páscoa em muitos países?",a:[{t:"O lírio branco.",ok:true},{t:"O cacto.",ok:false}]},
      {q:"Em que país pintam ovos de vermelho na Páscoa?",a:[{t:"Na Grécia.",ok:true},{t:"Na Islândia.",ok:false}]},
      {q:"A Páscoa é celebrada em que estação do ano?",a:[{t:"Primavera.",ok:true},{t:"Outono.",ok:false}]},
      {q:"O que representa o pintainho que sai do ovo?",a:[{t:"Novo começo e vida nova.",ok:true},{t:"Tristeza e despedida.",ok:false}]},
      {q:"O que é tradição fazer com o Folar de Páscoa?",a:[{t:"Partilhar com a família e amigos.",ok:true},{t:"Guardar durante um ano.",ok:false}]},
      {q:"Em França, quem traz os ovos segundo a tradição imaginativa?",a:[{t:"Sinos mágicos que voam longe e voltam.",ok:true},{t:"O Pai Natal.",ok:false}]},
      {q:"A Páscoa em Portugal também se chama…",a:[{t:"Páscoa Florida.",ok:true},{t:"Páscoa Gelada.",ok:false}]},
      {q:"Qual é o símbolo de paz muito usado na Páscoa?",a:[{t:"A pomba branca.",ok:true},{t:"O leão.",ok:false}]},
      {q:"Quando começa a Primavera?",a:[{t:"Por volta do dia 20 de março.",ok:true},{t:"No dia 1 de fevereiro.",ok:false}]},
      {q:"Os primeiros ovos de chocolate surgiram em que século?",a:[{t:"Século XIX (anos 1800).",ok:true},{t:"Século XVI (anos 1500).",ok:false}]},
      {q:"O coelho é símbolo de Páscoa porque representa…",a:[{t:"Fertilidade e vida nova.",ok:true},{t:"Velocidade.",ok:false}]},
      {q:"Como se chama o coelho mágico alemão da Páscoa?",a:[{t:"Osterhase.",ok:true},{t:"Hasenbrot.",ok:false}]},
      {q:"O cordeiro na Páscoa representa…",a:[{t:"Inocência e gentileza.",ok:true},{t:"Força e poder.",ok:false}]},
      {q:"O que é o equinócio de Primavera?",a:[{t:"O dia com igual duração de dia e noite.",ok:true},{t:"O dia mais quente do ano.",ok:false}]},
    ],
    ovos: [
      {q:"Em que país são famosos os ovos 'pysanky'?",a:[{t:"Ucrânia.",ok:true},{t:"Brasil.",ok:false},{t:"Japão.",ok:false}],exp:"Os pysanky ucranianos são pintados com cera e corantes em padrões geométricos. É uma arte com mais de 2000 anos de história!"},
      {q:"Os ovos de chocolate surgiram em que século?",a:[{t:"Século XIX (anos 1800).",ok:true},{t:"Século XVI.",ok:false},{t:"Século XXI.",ok:false}],exp:"Os primeiros ovos de chocolate apareceram em França e no Reino Unido nos anos 1800 e hoje são tradição em quase todo o mundo!"},
      {q:"Em que país batem ovos vermelhos uns nos outros?",a:[{t:"Grécia.",ok:true},{t:"Noruega.",ok:false}]},
      {q:"O que se faz numa 'caça ao ovo'?",a:[{t:"As crianças procuram ovos escondidos.",ok:true},{t:"Adultos correm com ovos.",ok:false}]},
      {q:"Os pysanky são pintados com…",a:[{t:"Cera e corantes.",ok:true},{t:"Tinta acrílica.",ok:false}]},
      {q:"O ovo Kinder Surprise tem o quê dentro?",a:[{t:"Um brinquedo para montar.",ok:true},{t:"Uma moeda.",ok:false}]},
      {q:"Qual a forma típica de um ovo?",a:[{t:"Oval.",ok:true},{t:"Quadrada.",ok:false}]},
      {q:"Quantos dias demora um pintainho a sair do ovo?",a:[{t:"Cerca de 21 dias.",ok:true},{t:"Cerca de 3 dias.",ok:false},{t:"Cerca de 100 dias.",ok:false}],exp:"A galinha choca o ovo durante 21 dias. Quando o pintainho está pronto, parte a casca com o seu biquinho numa ponta especial chamada dente de ovo!"},
      {q:"O ovo simboliza…",a:[{t:"Vida nova e renascimento.",ok:true},{t:"Fim e tristeza.",ok:false}]},
      {q:"Em que continente surgiram os ovos de chocolate?",a:[{t:"Europa.",ok:true},{t:"América do Sul.",ok:false},{t:"Ásia.",ok:false}],exp:"Os ovos de chocolate foram inventados na Europa no século XIX. O cacau veio das Américas, mas foram os europeus que criaram esta deliciosa tradição!"},
      {q:"Como guardar chocolate para não derreter?",a:[{t:"Lugar fresco, seco e sem sol.",ok:true},{t:"Sempre no frigorífico.",ok:false}]},
      {q:"Os ovos pysanky têm mais de quantos anos de história?",a:[{t:"2000 anos.",ok:true},{t:"200 anos.",ok:false}]},
      {q:"O que representa a cor vermelha nos ovos gregos?",a:[{t:"Alegria e boa sorte.",ok:true},{t:"Perigo.",ok:false}]},
      {q:"Qual o país famoso pela caça ao ovo na residência do Presidente?",a:[{t:"Estados Unidos da América.",ok:true},{t:"Canadá.",ok:false}]},
      {q:"O chocolate vem do…",a:[{t:"Cacaueiro.",ok:true},{t:"Carvalho.",ok:false}]},
      {q:"Ovos pintados de que cor simbolizam a Páscoa grega?",a:[{t:"Vermelho vivo.",ok:true},{t:"Verde.",ok:false}]},
      {q:"A arte de decorar ovos na Ucrânia chama-se…",a:[{t:"Pysanky.",ok:true},{t:"Sushi.",ok:false}]},
      {q:"Que sabor têm os ovos de Páscoa mais comuns?",a:[{t:"Chocolate.",ok:true},{t:"Morango.",ok:false}]},
      {q:"Os ovos de Páscoa de chocolate foram inventados para…",a:[{t:"Tornar a tradição dos ovos mais saborosa.",ok:true},{t:"Substituir os ovos de galinha.",ok:false}]},
      {q:"Pintar ovos de Páscoa é uma tradição de há…",a:[{t:"Milhares de anos.",ok:true},{t:"50 anos.",ok:false}]},
    ],
    coelho: [
      {q:"De onde veio a tradição do Coelho da Páscoa?",a:[{t:"Da Alemanha.",ok:true},{t:"Da China.",ok:false},{t:"De Espanha.",ok:false}],exp:"O coelho mágico Osterhase nasceu na Alemanha. Os imigrantes alemães levaram esta tradição para o mundo inteiro!"},
      {q:"Como se chama o coelho mágico alemão?",a:[{t:"Osterhase.",ok:true},{t:"Hasenbrot.",ok:false}]},
      {q:"O coelho representa…",a:[{t:"Fertilidade e vida nova.",ok:true},{t:"Força e velocidade.",ok:false}]},
      {q:"Onde esconde os ovos o Coelho da Páscoa?",a:[{t:"No jardim, em ninhos.",ok:true},{t:"No telhado.",ok:false}]},
      {q:"O que come um coelho selvagem?",a:[{t:"Ervas e vegetais.",ok:true},{t:"Peixe.",ok:false}]},
      {q:"Qual é o pelo típico do coelho da Páscoa nas ilustrações?",a:[{t:"Branco e fofo.",ok:true},{t:"Preto e liso.",ok:false}]},
      {q:"O coelho é um animal…",a:[{t:"Mamífero.",ok:true},{t:"Réptil.",ok:false}]},
      {q:"Os coelhos selvagens vivem em…",a:[{t:"Tocas no chão.",ok:true},{t:"Ninhos nas árvores.",ok:false}]},
      {q:"O coelho da Páscoa é associado à…",a:[{t:"Primavera e renascimento.",ok:true},{t:"Neve e Inverno.",ok:false}]},
      {q:"Os coelhos têm bons sentidos de…",a:[{t:"Audição e olfato.",ok:true},{t:"Visão noturna perfeita.",ok:false}]},
      {q:"A tradição do Osterhase chegou aos EUA com imigrantes de…",a:[{t:"Alemanha.",ok:true},{t:"França.",ok:false}]},
      {q:"Qual a principal característica física do coelho?",a:[{t:"Orelhas compridas.",ok:true},{t:"Chifres.",ok:false}]},
      {q:"O coelho salta com as suas…",a:[{t:"Patas traseiras mais compridas.",ok:true},{t:"Patas dianteiras.",ok:false}]},
      {q:"O coelho na Páscoa simboliza sobretudo…",a:[{t:"Nova vida e Primavera.",ok:true},{t:"Frio e Inverno.",ok:false}]},
      {q:"Os coelhos podem ser domesticados?",a:[{t:"Sim, são animais de estimação populares.",ok:true},{t:"Não, são sempre selvagens.",ok:false}]},
      {q:"Como se chamam os bebés dos coelhos?",a:[{t:"Coelhinhos ou láparo.",ok:true},{t:"Borrego.",ok:false}]},
      {q:"O coelho costuma ter quantos filhotes por ninhada?",a:[{t:"Entre 4 e 8.",ok:true},{t:"Apenas 1.",ok:false}]},
      {q:"Os coelhos comem principalmente quando?",a:[{t:"Ao amanhecer e ao anoitecer.",ok:true},{t:"Apenas à noite.",ok:false}]},
      {q:"O coelho é herbívoro. O que significa isso?",a:[{t:"Come apenas plantas.",ok:true},{t:"Come carne.",ok:false}]},
      {q:"Que cor têm as orelhas internas do coelho branco?",a:[{t:"Rosa.",ok:true},{t:"Azul.",ok:false}]},
    ],
    primavera: [
      {q:"Quando começa a Primavera?",a:[{t:"Por volta de 20 de março.",ok:true},{t:"1 de fevereiro.",ok:false},{t:"1 de maio.",ok:false}],exp:"A Primavera começa no equinócio — por volta de 20 de março — quando o dia e a noite têm igual duração em toda a Terra."},
      {q:"O que é o equinócio de Primavera?",a:[{t:"O dia em que dia e noite têm igual duração.",ok:true},{t:"O dia mais quente.",ok:false}]},
      {q:"Qual destas flores é da Primavera?",a:[{t:"A tulipa.",ok:true},{t:"O pinheiro.",ok:false}]},
      {q:"Na Primavera, os dias são…",a:[{t:"Mais longos e quentes.",ok:true},{t:"Mais curtos e frios.",ok:false}]},
      {q:"O que acontece às flores na Primavera?",a:[{t:"Florescem e abrem.",ok:true},{t:"Morrem todas.",ok:false}]},
      {q:"Que estação vem depois da Primavera?",a:[{t:"Verão.",ok:true},{t:"Inverno.",ok:false}]},
      {q:"O narciso é uma flor de…",a:[{t:"Primavera.",ok:true},{t:"Outono.",ok:false}]},
      {q:"Na Primavera, os pássaros…",a:[{t:"Cantam e fazem ninhos.",ok:true},{t:"Hibernam.",ok:false}]},
      {q:"Qual é a estação depois do Inverno?",a:[{t:"Primavera.",ok:true},{t:"Verão.",ok:false}]},
      {q:"O que é a hibernação?",a:[{t:"Animais que dormem todo o Inverno.",ok:true},{t:"Animais que dormem no Verão.",ok:false}]},
      {q:"As abelhas são mais ativas em que estação?",a:[{t:"Primavera e Verão.",ok:true},{t:"Inverno.",ok:false}]},
      {q:"O cerejeiro tem flores na…",a:[{t:"Primavera.",ok:true},{t:"Dezembro.",ok:false}]},
      {q:"Qual flor é símbolo da Páscoa?",a:[{t:"O lírio branco.",ok:true},{t:"O cacto.",ok:false}]},
      {q:"Na Primavera, o que fazem as borboletas?",a:[{t:"Saem das crisálidas e voam.",ok:true},{t:"Hibernam.",ok:false}]},
      {q:"O equinócio de Primavera ocorre em que mês?",a:[{t:"Março.",ok:true},{t:"Junho.",ok:false}]},
      {q:"Primavera em inglês diz-se…",a:[{t:"Spring.",ok:true},{t:"Summer.",ok:false}]},
      {q:"As tulipas crescem a partir de…",a:[{t:"Bolbos plantados no Outono.",ok:true},{t:"Sementes plantadas no Verão.",ok:false}]},
      {q:"O girassol vira-se sempre para…",a:[{t:"O Sol.",ok:true},{t:"A Lua.",ok:false}]},
      {q:"Na Primavera, os rios enchem com…",a:[{t:"A neve derretida das montanhas.",ok:true},{t:"A chuva do Verão.",ok:false}]},
      {q:"Primavera em espanhol diz-se…",a:[{t:"Primavera.",ok:true},{t:"Verano.",ok:false}]},
    ],
    tradicoes: [
      {q:"O Folar da Páscoa é típico de Portugal?",a:[{t:"Sim, tem ovos cozidos por cima.",ok:true},{t:"Não existe em Portugal.",ok:false},{t:"É uma sobremesa francesa.",ok:false}],exp:"Sim! O Folar é uma das tradições mais queridas da Páscoa portuguesa. Partilhá-lo em família é um momento especial em toda Portugal."},
      {q:"Na Suécia, na semana da Páscoa, as crianças…",a:[{t:"Disfarçam-se de bruxinhas e trocam ramos por doces.",ok:true},{t:"Lançam foguetes.",ok:false}]},
      {q:"Na Casa do Presidente dos EUA, que tradição de Páscoa existe?",a:[{t:"Uma grande caça ao ovo no jardim.",ok:true},{t:"Um concurso de dança.",ok:false}]},
      {q:"Em que país pintam ovos de vermelho?",a:[{t:"Grécia.",ok:true},{t:"Finlândia.",ok:false}]},
      {q:"A Páscoa em Portugal chama-se…",a:[{t:"Páscoa Florida.",ok:true},{t:"Páscoa Gelada.",ok:false}]},
      {q:"A tradição do Coelho chegou aos EUA com imigrantes de…",a:[{t:"Alemanha.",ok:true},{t:"Portugal.",ok:false}]},
      {q:"Em que país é famosa a tradição dos pysanky?",a:[{t:"Ucrânia.",ok:true},{t:"Brasil.",ok:false}]},
      {q:"Em França, há uma tradição imaginativa sobre quem traz os ovos. É…",a:[{t:"Sinos mágicos que voam muito longe.",ok:true},{t:"O Pai Natal.",ok:false}]},
      {q:"Na Grécia, o que fazem com os ovos vermelhos?",a:[{t:"Batem-nos uns nos outros.",ok:true},{t:"Enterram-nos.",ok:false}]},
      {q:"O Folar pode ser doce ou salgado?",a:[{t:"Sim, há os dois tipos.",ok:true},{t:"Só existe doce.",ok:false}]},
      {q:"O Folar de Valpaços é famoso em que região?",a:[{t:"Trás-os-Montes.",ok:true},{t:"Algarve.",ok:false}]},
      {q:"Que refeição tradicional é feita na Páscoa em Portugal?",a:[{t:"Cabrito ou borrego assado.",ok:true},{t:"Sushi.",ok:false}]},
      {q:"Na Austrália, o Bilby substitui o coelho da Páscoa porque…",a:[{t:"O coelho é uma praga invasora.",ok:true},{t:"Os coelhos não existem lá.",ok:false}]},
      {q:"Qual é o doce mais popular da Páscoa em quase todo o mundo?",a:[{t:"Os ovos de chocolate.",ok:true},{t:"Os rebuçados de hortelã.",ok:false}]},
      {q:"Em Portugal, os ovos de Páscoa são normalmente oferecidos a quem?",a:[{t:"Às crianças, pelos familiares.",ok:true},{t:"Apenas aos adultos.",ok:false}]},
      {q:"Que flores são usadas para decorar a casa na Páscoa em Portugal?",a:[{t:"Giesta, narciso e tulipa.",ok:true},{t:"Cacto e suculentas.",ok:false}]},
      {q:"O que é comum fazer no domingo de Páscoa em família em Portugal?",a:[{t:"Almoçar em conjunto e partilhar o Folar.",ok:true},{t:"Ir à praia nadar.",ok:false}]},
      {q:"Que animal é o símbolo da Páscoa mais famoso em Portugal?",a:[{t:"O coelho.",ok:true},{t:"O gato.",ok:false}]},
      {q:"Na Páscoa, os portugueses costumam reunir-se em…",a:[{t:"Família, para almoçar e partilhar ovos.",ok:true},{t:"Estádios de futebol.",ok:false}]},
      {q:"O Folar da Páscoa é um bolo feito com que especiarias?",a:[{t:"Canela e erva-doce.",ok:true},{t:"Pimenta e alho.",ok:false}]},
    ],
    natureza: [
      {q:"O que fazem muitos animais na Primavera?",a:[{t:"Têm os seus filhotes.",ok:true},{t:"Hibernam.",ok:false}]},
      {q:"O que é uma crisálida?",a:[{t:"A casca onde uma lagarta se transforma em borboleta.",ok:true},{t:"Um tipo de ovo.",ok:false},{t:"Um inseto voador.",ok:false}],exp:"A lagarta envolve-se numa crisálida e transforma-se em borboleta — é a metamorfose! Um processo incrível que acontece na Primavera."},
      {q:"Por que são importantes as abelhas?",a:[{t:"Polinizam as flores.",ok:true},{t:"Comem insetos.",ok:false}]},
      {q:"O que é migração de aves?",a:[{t:"Viajam para zonas mais quentes sazonalmente.",ok:true},{t:"Mudam de cor.",ok:false}]},
      {q:"O que é a metamorfose?",a:[{t:"A transformação de um animal (ex: lagarta em borboleta).",ok:true},{t:"Quando um animal cresce.",ok:false}]},
      {q:"As flores têm pétalas para…",a:[{t:"Atrair insetos polinizadores.",ok:true},{t:"Fazer sombra.",ok:false}]},
      {q:"A cegonha é uma ave que migra para Portugal na…",a:[{t:"Primavera.",ok:true},{t:"Inverno.",ok:false}]},
      {q:"O mel é produzido pelas…",a:[{t:"Abelhas.",ok:true},{t:"Formigas.",ok:false}]},
      {q:"As árvores de folha caduca perdem as folhas no…",a:[{t:"Outono.",ok:true},{t:"Verão.",ok:false}]},
      {q:"O que é a fotossíntese?",a:[{t:"Plantas usam sol e CO2 para fazer comida.",ok:true},{t:"Plantas bebem água pela raiz apenas.",ok:false}]},
      {q:"O que é o néctar das flores?",a:[{t:"Um líquido doce que atrai insetos.",ok:true},{t:"A semente da flor.",ok:false}]},
      {q:"Uma borboleta começa a sua vida como…",a:[{t:"Ovo, depois lagarta.",ok:true},{t:"Já nasce borboleta.",ok:false}]},
      {q:"Os ouriços hibernam porque…",a:[{t:"Não há comida suficiente no Inverno.",ok:true},{t:"Têm medo do frio.",ok:false}]},
      {q:"Quantas patas tem um inseto?",a:[{t:"6.",ok:true},{t:"8.",ok:false}]},
      {q:"O que é um anfíbio?",a:[{t:"Animal que vive na água e em terra (ex: rã).",ok:true},{t:"Animal que voa.",ok:false}]},
      {q:"A andorinha é uma ave que…",a:[{t:"Migra e regressa na Primavera.",ok:true},{t:"Fica em Portugal todo o ano.",ok:false}]},
      {q:"O que produzem as flores para atrair borboletas?",a:[{t:"Néctar.",ok:true},{t:"Mel.",ok:false}]},
      {q:"Quantos braços tem um polvo?",a:[{t:"8.",ok:true},{t:"6.",ok:false}]},
      {q:"A rã é um…",a:[{t:"Anfíbio.",ok:true},{t:"Réptil.",ok:false}]},
      {q:"Como se chamam as flores masculinas e femininas?",a:[{t:"Estame (masc.) e pistilo (fem.).",ok:true},{t:"Pétala e folha.",ok:false}]},
    ],
    simbolos: [
      {q:"A pomba branca simboliza…",a:[{t:"Paz e esperança.",ok:true},{t:"Perigo.",ok:false},{t:"Inverno.",ok:false}],exp:"A pomba branca é um símbolo universal de paz e esperança, muito usado na Páscoa e na Primavera como sinal de novo começo."},
      {q:"O pintainho a sair do ovo simboliza…",a:[{t:"Novo começo.",ok:true},{t:"Tristeza.",ok:false}]},
      {q:"O lírio branco representa…",a:[{t:"Pureza e renovação.",ok:true},{t:"Perigo.",ok:false}]},
      {q:"O cordeiro simboliza…",a:[{t:"Inocência e gentileza.",ok:true},{t:"Poder.",ok:false}]},
      {q:"O ovo representa…",a:[{t:"Vida nova.",ok:true},{t:"Fim.",ok:false}]},
      {q:"O coelho representa…",a:[{t:"Fertilidade e Primavera.",ok:true},{t:"Inverno.",ok:false}]},
      {q:"A cor verde na Páscoa representa…",a:[{t:"A natureza e a esperança.",ok:true},{t:"Perigo.",ok:false}]},
      {q:"A cor amarela dos narcisos representa…",a:[{t:"Alegria e Sol.",ok:true},{t:"Tristeza.",ok:false}]},
      {q:"O ovo dourado é símbolo de…",a:[{t:"Algo especial e precioso.",ok:true},{t:"Perigo.",ok:false}]},
      {q:"O girassol representa…",a:[{t:"Alegria, luz e calor.",ok:true},{t:"Frio e escuridão.",ok:false}]},
      {q:"O ninho com ovos simboliza…",a:[{t:"Família, proteção e nova vida.",ok:true},{t:"Abandono.",ok:false}]},
      {q:"A borboleta é símbolo de…",a:[{t:"Transformação e liberdade.",ok:true},{t:"Medo.",ok:false}]},
      {q:"As flores da Primavera representam…",a:[{t:"Alegria e renovação.",ok:true},{t:"Tristeza.",ok:false}]},
      {q:"A cor branca no lírio representa…",a:[{t:"Pureza.",ok:true},{t:"Luto.",ok:false}]},
      {q:"O pinto (pintainho) é símbolo de…",a:[{t:"Inocência e nova vida.",ok:true},{t:"Velocidade.",ok:false}]},
      {q:"A cesta de Páscoa com ovos representa…",a:[{t:"Abundância e alegria.",ok:true},{t:"Vazio.",ok:false}]},
      {q:"O arco-íris na Primavera é símbolo de…",a:[{t:"Esperança e beleza.",ok:true},{t:"Tempestade.",ok:false}]},
      {q:"A semente simboliza…",a:[{t:"Potencial e novo começo.",ok:true},{t:"Fim de algo.",ok:false}]},
      {q:"O mel das abelhas simboliza…",a:[{t:"Doçura e trabalho.",ok:true},{t:"Amargura.",ok:false}]},
      {q:"A Primavera é representada pela cor…",a:[{t:"Verde e rosa.",ok:true},{t:"Cinzento.",ok:false}]},
    ],
    animais: [
      {q:"Quantos dias demora um pintainho a sair do ovo?",a:[{t:"Cerca de 21 dias.",ok:true},{t:"Cerca de 3 dias.",ok:false}]},
      {q:"Qual destes nasce de um ovo?",a:[{t:"A galinha.",ok:true},{t:"O gato.",ok:false}]},
      {q:"O que come um coelho?",a:[{t:"Ervas e vegetais.",ok:true},{t:"Peixe.",ok:false}]},
      {q:"Como se chamam os bebés das ovelhas?",a:[{t:"Borregos.",ok:true},{t:"Leitões.",ok:false}]},
      {q:"Quantas patas tem uma aranha?",a:[{t:"8.",ok:true},{t:"6.",ok:false}]},
      {q:"Qual animal faz mel?",a:[{t:"A abelha.",ok:true},{t:"A formiga.",ok:false}]},
      {q:"Como se chama o bebé da vaca?",a:[{t:"Vitelo.",ok:true},{t:"Borrego.",ok:false}]},
      {q:"Qual é o maior animal terrestre?",a:[{t:"O elefante.",ok:true},{t:"O hipopótamo.",ok:false}]},
      {q:"Os pinguins vivem no…",a:[{t:"Polo Sul.",ok:true},{t:"Polo Norte.",ok:false}]},
      {q:"Qual destas aves não voa?",a:[{t:"O avestruz.",ok:true},{t:"A águia.",ok:false}]},
      {q:"A rã é um…",a:[{t:"Anfíbio.",ok:true},{t:"Réptil.",ok:false}]},
      {q:"Como se chama o bebé da galinha?",a:[{t:"Pintainho.",ok:true},{t:"Borrego.",ok:false}]},
      {q:"Qual destes é um mamífero?",a:[{t:"O golfinho.",ok:true},{t:"O tubarão.",ok:false}]},
      {q:"As borboletas começam como…",a:[{t:"Lagartas.",ok:true},{t:"Já nascem borboletas.",ok:false}]},
      {q:"Quantos braços tem um polvo?",a:[{t:"8.",ok:true},{t:"6.",ok:false}]},
      {q:"O que comem as abelhas?",a:[{t:"Néctar e pólen das flores.",ok:true},{t:"Insetos.",ok:false}]},
      {q:"Os ouriços hibernam no…",a:[{t:"Inverno.",ok:true},{t:"Verão.",ok:false}]},
      {q:"Como se chama o bebé do pato?",a:[{t:"Patinho.",ok:true},{t:"Pintainho.",ok:false}]},
      {q:"Qual é o animal mais rápido do mundo?",a:[{t:"O guepardo.",ok:true},{t:"O leão.",ok:false}]},
      {q:"Como se chamam os bebés dos coelhos?",a:[{t:"Láparo ou coelhinho.",ok:true},{t:"Borrego.",ok:false}]},
    ],
    chocolate: [
      {q:"Em que continente surgiram os ovos de chocolate?",a:[{t:"Europa.",ok:true},{t:"América do Sul.",ok:false}]},
      {q:"O cacau vem de…",a:[{t:"Uma árvore tropical, o cacaueiro.",ok:true},{t:"Uma pedra mineral.",ok:false}]},
      {q:"O Kinder Surprise tem o quê dentro?",a:[{t:"Um brinquedo para montar.",ok:true},{t:"Uma moeda.",ok:false}]},
      {q:"Como guardar chocolate para não derreter?",a:[{t:"Lugar fresco, seco e sem sol.",ok:true},{t:"Sempre no frigorífico.",ok:false}]},
      {q:"Os ovos de chocolate apareceram em que século?",a:[{t:"Século XIX.",ok:true},{t:"Século XX.",ok:false}]},
      {q:"O chocolate preto tem mais ou menos cacau que o de leite?",a:[{t:"Mais cacau.",ok:true},{t:"Menos cacau.",ok:false}]},
      {q:"O cacaueiro cresce em zonas…",a:[{t:"Tropicais quentes e húmidas.",ok:true},{t:"Frias e secas.",ok:false}]},
      {q:"O chocolate branco contém…",a:[{t:"Manteiga de cacau, mas não cacau sólido.",ok:true},{t:"Cacau puro.",ok:false}]},
      {q:"Qual país é famoso por chocolates de alta qualidade?",a:[{t:"Suíça e Bélgica.",ok:true},{t:"Rússia.",ok:false}]},
      {q:"O chocolate amargo é mais saudável porque…",a:[{t:"Tem mais antioxidantes e menos açúcar.",ok:true},{t:"Não tem gordura.",ok:false}]},
      {q:"Os maias e astecas bebiam cacau como…",a:[{t:"Uma bebida amarga e picante.",ok:true},{t:"Um sumo de fruta.",ok:false}]},
      {q:"Quando é que o chocolate chegou à Europa?",a:[{t:"Século XVI, trazido das Américas.",ok:true},{t:"Século XIX.",ok:false}]},
      {q:"Como se chama a semente do cacaueiro?",a:[{t:"Grão de cacau.",ok:true},{t:"Semente de chocolate.",ok:false}]},
      {q:"O primeiro ovo de chocolate foi feito em…",a:[{t:"França ou Reino Unido.",ok:true},{t:"Portugal.",ok:false}]},
      {q:"Qual é a cor do cacau cru?",a:[{t:"Castanho-roxo.",ok:true},{t:"Amarelo.",ok:false}]},
      {q:"O chocolate ao leite tem…",a:[{t:"Leite em pó ou condensado.",ok:true},{t:"Sumo de limão.",ok:false}]},
      {q:"O que é a temperagem do chocolate?",a:[{t:"Técnica de aquecimento e arrefecimento para ficar brilhante.",ok:true},{t:"Adicionar pimenta.",ok:false}]},
      {q:"Qual sabor de chocolate é mais doce?",a:[{t:"O chocolate branco.",ok:true},{t:"O chocolate preto.",ok:false}]},
      {q:"O cacau foi domesticado por que civilizações antigas?",a:[{t:"Maias e Astecas.",ok:true},{t:"Egípcios.",ok:false}]},
      {q:"Qual a diferença entre cacau e chocolate?",a:[{t:"O chocolate é feito com cacau + manteiga de cacau + açúcar.",ok:true},{t:"São a mesma coisa.",ok:false}]},
    ],
    portugal: [
      {q:"Como se chama o bolo típico português da Páscoa?",a:[{t:"Folar da Páscoa.",ok:true},{t:"Broa de milho.",ok:false},{t:"Bolo-rei.",ok:false}],exp:"O Folar é o bolo mais típico da Páscoa portuguesa! Pode ser doce (com canela) ou salgado (com carnes). Cada região tem a sua versão especial."},
      {q:"O Folar tem o quê por cima?",a:[{t:"Ovos cozidos.",ok:true},{t:"Azeitonas.",ok:false}]},
      {q:"As 'Caras de Páscoa' são bonecos de massa do…",a:[{t:"Alentejo.",ok:true},{t:"Açores.",ok:false}]},
      {q:"A Páscoa em Portugal também se chama…",a:[{t:"Páscoa Florida.",ok:true},{t:"Páscoa Gelada.",ok:false}]},
      {q:"O Folar pode ser doce ou salgado?",a:[{t:"Sim, há os dois tipos.",ok:true},{t:"Só existe doce.",ok:false}]},
      {q:"O Folar de Valpaços é famoso em que região?",a:[{t:"Trás-os-Montes.",ok:true},{t:"Algarve.",ok:false}]},
      {q:"O Folar salgado tem geralmente que ingredientes?",a:[{t:"Chouriço, presunto e carne.",ok:true},{t:"Frango.",ok:false}]},
      {q:"Que refeição é típica do almoço de Páscoa em Portugal?",a:[{t:"Cabrito ou borrego assado.",ok:true},{t:"Bacalhau frito.",ok:false}]},
      {q:"Em que mês é normalmente a Páscoa em Portugal?",a:[{t:"Entre março e abril.",ok:true},{t:"Em agosto.",ok:false}]},
      {q:"Que flores são típicas da Primavera em Portugal?",a:[{t:"Giesta, narciso e tulipa.",ok:true},{t:"Cacto e suculentas.",ok:false}]},
      {q:"O que é o Mercado da Páscoa em Portugal?",a:[{t:"Uma feira com artesanato, flores e produtos regionais.",ok:true},{t:"Um festival de música.",ok:false}]},
      {q:"Em que região de Portugal é famosa a Festa das Rosas?",a:[{t:"Vila Franca do Campo, nos Açores.",ok:true},{t:"Évora.",ok:false}]},
      {q:"O VanBerto's gosta de que bolo típico de Páscoa?",a:[{t:"Do Folar, claro!",ok:true},{t:"Do bolo-rei.",ok:false}]},
      {q:"Em Portugal, os ovos de Páscoa são normalmente oferecidos a quem?",a:[{t:"Às crianças, pelos familiares.",ok:true},{t:"Apenas aos adultos.",ok:false}]},
      {q:"Que animal é o símbolo da Páscoa mais famoso em Portugal?",a:[{t:"O coelho.",ok:true},{t:"O gato.",ok:false}]},
      {q:"Na Páscoa, os portugueses costumam reunir-se em…",a:[{t:"Família, para almoçar e partilhar ovos.",ok:true},{t:"Estádios de futebol.",ok:false}]},
      {q:"O Folar da Páscoa é um bolo feito com que especiarias?",a:[{t:"Canela e erva-doce.",ok:true},{t:"Pimenta e alho.",ok:false}]},
      {q:"Que cor têm tipicamente os fatos de Páscoa das crianças?",a:[{t:"Cores alegres e vivas como amarelo e rosa.",ok:true},{t:"Preto e cinzento.",ok:false}]},
      {q:"Em Portugal, visitar a família na Páscoa é uma tradição de…",a:[{t:"Domingo de Páscoa.",ok:true},{t:"Dia de Todos os Santos.",ok:false}]},
      {q:"Qual é a tradição de caça ao ovo em Portugal?",a:[{t:"Os pais escondem ovos de chocolate para as crianças encontrarem.",ok:true},{t:"Não existe esta tradição.",ok:false}]},
    ]
  };

  // ===== Temas visuais (paleta Páscoa/Primavera) =====
  const THEMES = [
    { skyTop:0x87d4f0, skyBot:0xd4f5c0, hillColor:0x4ade80, grassTop:0x22c55e, platTint:0x86efac, doorTint:0xfbbf24 },
    { skyTop:0xffd6e7, skyBot:0xfff0e8, hillColor:0xf9a8d4, grassTop:0xec4899, platTint:0xfda4af, doorTint:0x818cf8 },
    { skyTop:0xfef9c3, skyBot:0xfef3c7, hillColor:0xa3e635, grassTop:0x65a30d, platTint:0xbef264, doorTint:0xf97316 },
    { skyTop:0xd1fae5, skyBot:0xecfdf5, hillColor:0x6ee7b7, grassTop:0x059669, platTint:0x6ee7b7,  doorTint:0xff6b6b },
    { skyTop:0xede9fe, skyBot:0xf5f3ff, hillColor:0xc4b5fd, grassTop:0x7c3aed, platTint:0xa78bfa,  doorTint:0x34d399 },
    { skyTop:0xffedd5, skyBot:0xfef3c7, hillColor:0xfca5a1, grassTop:0xef4444, platTint:0xfca5a5,  doorTint:0x2dd4bf },
    { skyTop:0xe0f2fe, skyBot:0xf0f9ff, hillColor:0x7dd3fc, grassTop:0x0284c7, platTint:0x7dd3fc,  doorTint:0xfb923c },
    { skyTop:0xdcfce7, skyBot:0xf0fdf4, hillColor:0x86efac, grassTop:0x16a34a, platTint:0x86efac,  doorTint:0xf472b6 },
    { skyTop:0xfce7f3, skyBot:0xfff1f2, hillColor:0xfda4af, grassTop:0xe11d48, platTint:0xfda4af,  doorTint:0x4ade80 },
    { skyTop:0xe8f8ff, skyBot:0xffffff, hillColor:0x93c5fd, grassTop:0x2563eb, platTint:0x93c5fd,  doorTint:0xfde047 },
  ];

  // ===== Níveis — ❤️ apenas nos níveis 5, 8, 11, 13, 15 =====
  const LEVELS = [
    { name:"Nível 1 — Os Primeiros Ovos",    theme:0, quizTheme:"pascoa",    worldW:2600, spawn:{x:120,y:460}, doorX:2200,
      platforms:[{x:0,y:520,w:700,h:40},{x:800,y:460,w:280,h:26},{x:1180,y:395,w:280,h:26},{x:1560,y:460,w:280,h:26},{x:1900,y:520,w:900,h:40}],
      items:[{x:800,y:410,kind:"egg_blue"},{x:1180,y:345,kind:"egg_yellow"},{x:1560,y:410,kind:"flower"},{x:400,y:470,kind:"egg_pink"}],
      malwares:[{x:600,y:480,vx:130},{x:1750,y:480,vx:-140}] },
    { name:"Nível 2 — O Coelho Saltitão",    theme:1, quizTheme:"coelho",    worldW:2800, spawn:{x:120,y:460}, doorX:2450,
      platforms:[{x:0,y:520,w:620,h:40},{x:720,y:460,w:260,h:26},{x:1080,y:385,w:260,h:26},{x:1440,y:460,w:260,h:26},{x:1800,y:385,w:260,h:26},{x:2140,y:520,w:900,h:40}],
      items:[{x:720,y:410,kind:"egg_yellow"},{x:1080,y:335,kind:"egg_gold"},{x:1440,y:410,kind:"flower"},{x:1800,y:335,kind:"basket"}],
      malwares:[{x:500,y:480,vx:145},{x:1560,y:480,vx:-155},{x:2300,y:480,vx:140}] },
    { name:"Nível 3 — Ovos Coloridos",        theme:2, quizTheme:"ovos",      worldW:2900, spawn:{x:120,y:460}, doorX:2560,
      platforms:[{x:0,y:520,w:520,h:40},{x:620,y:470,w:240,h:26},{x:940,y:400,w:240,h:26},{x:1260,y:330,w:240,h:26},{x:1580,y:400,w:240,h:26},{x:1900,y:470,w:240,h:26},{x:2200,y:520,w:900,h:40}],
      items:[{x:620,y:420,kind:"egg_blue"},{x:940,y:350,kind:"egg_gold"},{x:1260,y:280,kind:"flower"},{x:1580,y:350,kind:"egg_pink"},{x:1900,y:420,kind:"egg_yellow"}],
      malwares:[{x:400,y:480,vx:155},{x:1400,y:480,vx:-160},{x:2050,y:480,vx:155}] },
    { name:"Nível 4 — A Primavera Chegou",   theme:3, quizTheme:"primavera", worldW:3000, spawn:{x:120,y:460}, doorX:2700,
      platforms:[{x:0,y:520,w:520,h:40},{x:640,y:460,w:260,h:26},{x:1010,y:380,w:260,h:26},{x:1380,y:460,w:260,h:26},{x:1750,y:380,w:260,h:26},{x:2120,y:460,w:260,h:26},{x:2460,y:520,w:840,h:40}],
      items:[{x:640,y:410,kind:"flower"},{x:1010,y:330,kind:"egg_blue"},{x:1380,y:410,kind:"egg_gold"},{x:1750,y:330,kind:"flower"},{x:2120,y:410,kind:"basket"}],
      malwares:[{x:440,y:480,vx:160},{x:1200,y:480,vx:-165},{x:1940,y:480,vx:165},{x:2640,y:480,vx:-160}] },
    { name:"Nível 5 — Tradições de Páscoa",  theme:4, quizTheme:"tradicoes", worldW:3000, spawn:{x:120,y:460}, doorX:2680,
      platforms:[{x:0,y:520,w:520,h:40},{x:610,y:460,w:240,h:26},{x:930,y:390,w:240,h:26},{x:1250,y:320,w:240,h:26},{x:1570,y:390,w:240,h:26},{x:1890,y:460,w:240,h:26},{x:2200,y:520,w:1000,h:40}],
      items:[{x:610,y:410,kind:"egg_yellow"},{x:930,y:340,kind:"flower"},{x:1250,y:270,kind:"egg_gold"},{x:1570,y:340,kind:"basket"},{x:1890,y:410,kind:"heart"},{x:320,y:470,kind:"egg_pink"}],
      malwares:[{x:500,y:480,vx:165},{x:1100,y:480,vx:-170},{x:1760,y:480,vx:170}], extraMid:true },
    { name:"Nível 6 — A Natureza Renasce",   theme:5, quizTheme:"natureza",  worldW:3000, spawn:{x:120,y:460}, doorX:2700,
      platforms:[{x:0,y:520,w:560,h:40},{x:680,y:460,w:240,h:26},{x:1040,y:380,w:240,h:26},{x:1400,y:300,w:240,h:26},{x:1760,y:380,w:240,h:26},{x:2120,y:460,w:240,h:26},{x:2460,y:520,w:840,h:40}],
      items:[{x:680,y:410,kind:"flower"},{x:1040,y:330,kind:"egg_blue"},{x:1400,y:250,kind:"egg_gold"},{x:1760,y:330,kind:"flower"},{x:2120,y:410,kind:"basket"}],
      malwares:[{x:460,y:480,vx:175},{x:1230,y:480,vx:-180},{x:1950,y:480,vx:180},{x:2700,y:480,vx:-175}], extraMid:true },
    { name:"Nível 7 — Símbolos de Páscoa",   theme:6, quizTheme:"simbolos",  worldW:3000, spawn:{x:120,y:460}, doorX:2700,
      platforms:[{x:0,y:520,w:520,h:40},{x:640,y:460,w:220,h:26},{x:980,y:380,w:220,h:26},{x:1320,y:300,w:220,h:26},{x:1660,y:380,w:220,h:26},{x:2000,y:460,w:220,h:26},{x:2360,y:520,w:940,h:40}],
      items:[{x:640,y:410,kind:"egg_pink"},{x:980,y:330,kind:"egg_gold"},{x:1320,y:250,kind:"flower"},{x:1660,y:330,kind:"basket"},{x:2000,y:410,kind:"egg_blue"}],
      malwares:[{x:480,y:480,vx:180},{x:1180,y:480,vx:-185},{x:1880,y:480,vx:185},{x:2580,y:480,vx:-180}], extraMid:true },
    { name:"Nível 8 — Animais da Primavera", theme:7, quizTheme:"animais",   worldW:3200, spawn:{x:120,y:460}, doorX:2900,
      platforms:[{x:0,y:520,w:560,h:40},{x:680,y:450,w:220,h:26},{x:1020,y:370,w:220,h:26},{x:1360,y:290,w:220,h:26},{x:1700,y:370,w:220,h:26},{x:2040,y:450,w:220,h:26},{x:2420,y:520,w:1000,h:40}],
      items:[{x:680,y:400,kind:"egg_yellow"},{x:1020,y:320,kind:"flower"},{x:1360,y:240,kind:"egg_gold"},{x:1700,y:320,kind:"basket"},{x:2040,y:400,kind:"heart"},{x:380,y:470,kind:"egg_pink"}],
      malwares:[{x:540,y:480,vx:190},{x:1230,y:480,vx:-195},{x:1930,y:480,vx:195},{x:2660,y:480,vx:-190}], extraMid:true },
    { name:"Nível 9 — O Ovo de Chocolate",   theme:8, quizTheme:"chocolate", worldW:3000, spawn:{x:120,y:460}, doorX:2700,
      platforms:[{x:0,y:520,w:500,h:40},{x:610,y:460,w:200,h:26},{x:910,y:380,w:200,h:26},{x:1210,y:300,w:200,h:26},{x:1510,y:220,w:200,h:26},{x:1810,y:300,w:200,h:26},{x:2110,y:380,w:200,h:26},{x:2460,y:520,w:840,h:40}],
      items:[{x:610,y:410,kind:"egg_blue"},{x:910,y:330,kind:"flower"},{x:1210,y:250,kind:"egg_gold"},{x:1510,y:170,kind:"basket"},{x:1810,y:250,kind:"flower"},{x:2110,y:330,kind:"egg_yellow"}],
      malwares:[{x:440,y:480,vx:200},{x:1080,y:480,vx:-205},{x:1730,y:480,vx:205},{x:2380,y:480,vx:-200}], extraMid:true },
    { name:"Nível 10 — Páscoa em Portugal!", theme:9, quizTheme:"portugal",  worldW:3200, spawn:{x:120,y:460}, doorX:2900,
      platforms:[{x:0,y:520,w:500,h:40},{x:600,y:460,w:200,h:26},{x:890,y:380,w:200,h:26},{x:1180,y:300,w:200,h:26},{x:1470,y:220,w:200,h:26},{x:1760,y:300,w:200,h:26},{x:2050,y:380,w:200,h:26},{x:2340,y:460,w:200,h:26},{x:2660,y:520,w:860,h:40}],
      items:[{x:600,y:410,kind:"egg_pink"},{x:890,y:330,kind:"flower"},{x:1180,y:250,kind:"egg_gold"},{x:1470,y:170,kind:"basket"},{x:1760,y:250,kind:"egg_gold"},{x:2050,y:330,kind:"flower"},{x:2340,y:410,kind:"egg_blue"}],
      malwares:[{x:440,y:480,vx:210},{x:1040,y:480,vx:-215},{x:1640,y:480,vx:215},{x:2240,y:480,vx:-210},{x:2840,y:480,vx:205}], extraMid:true },
    { name:"Nível 11 — Caça ao Ovo Dourado", theme:0, quizTheme:"ovos",      worldW:3000, spawn:{x:120,y:460}, doorX:2700,
      platforms:[{x:0,y:520,w:480,h:40},{x:570,y:460,w:190,h:26},{x:850,y:385,w:180,h:26},{x:1120,y:310,w:175,h:26},{x:1390,y:385,w:180,h:26},{x:1670,y:460,w:190,h:26},{x:2000,y:520,w:1000,h:40}],
      items:[{x:570,y:410,kind:"egg_yellow"},{x:1120,y:260,kind:"egg_gold"},{x:1670,y:410,kind:"flower"},{x:360,y:470,kind:"heart"}],
      malwares:[{x:440,y:480,vx:225},{x:1000,y:480,vx:-235},{x:1550,y:480,vx:235},{x:2200,y:480,vx:-225}], extraMid:true },
    { name:"Nível 12 — Borboletas e Flores",  theme:1, quizTheme:"natureza",  worldW:3200, spawn:{x:120,y:460}, doorX:2900,
      platforms:[{x:0,y:520,w:480,h:40},{x:560,y:450,w:180,h:26},{x:830,y:370,w:170,h:26},{x:1090,y:290,w:165,h:26},{x:1350,y:210,w:160,h:26},{x:1610,y:290,w:170,h:26},{x:1880,y:370,w:175,h:26},{x:2160,y:450,w:180,h:26},{x:2520,y:520,w:900,h:40}],
      items:[{x:560,y:400,kind:"flower"},{x:1090,y:240,kind:"egg_gold"},{x:1350,y:160,kind:"basket"},{x:1880,y:320,kind:"flower"},{x:2160,y:400,kind:"egg_pink"}],
      malwares:[{x:420,y:480,vx:240},{x:950,y:480,vx:-250},{x:1490,y:480,vx:250},{x:2040,y:480,vx:-240},{x:2720,y:480,vx:235}], extraMid:true },
    { name:"Nível 13 — O Ninho Escondido",    theme:2, quizTheme:"animais",   worldW:3000, spawn:{x:120,y:460}, doorX:2700,
      platforms:[{x:0,y:520,w:460,h:40},{x:540,y:460,w:170,h:26},{x:800,y:385,w:165,h:26},{x:1055,y:310,w:160,h:26},{x:1305,y:235,w:155,h:26},{x:1555,y:310,w:160,h:26},{x:1810,y:385,w:165,h:26},{x:2070,y:460,w:170,h:26},{x:2380,y:520,w:920,h:40}],
      items:[{x:540,y:410,kind:"egg_yellow"},{x:1055,y:260,kind:"flower"},{x:1305,y:185,kind:"egg_gold"},{x:1810,y:335,kind:"basket"},{x:2070,y:410,kind:"heart"}],
      malwares:[{x:400,y:480,vx:250},{x:910,y:480,vx:-260},{x:1430,y:480,vx:260},{x:1960,y:480,vx:-250},{x:2500,y:480,vx:245}], extraMid:true },
    { name:"Nível 14 — A Festa da Primavera", theme:3, quizTheme:"tradicoes", worldW:3400, spawn:{x:120,y:460}, doorX:3100,
      platforms:[{x:0,y:520,w:460,h:40},{x:550,y:460,w:165,h:26},{x:805,y:380,w:160,h:26},{x:1055,y:300,w:155,h:26},{x:1300,y:220,w:150,h:26},{x:1545,y:300,w:160,h:26},{x:1800,y:380,w:165,h:26},{x:2065,y:460,w:165,h:26},{x:2340,y:380,w:160,h:26},{x:2610,y:460,w:165,h:26},{x:2940,y:520,w:760,h:40}],
      items:[{x:550,y:410,kind:"flower"},{x:1055,y:250,kind:"egg_gold"},{x:1300,y:170,kind:"basket"},{x:1800,y:330,kind:"egg_gold"},{x:2340,y:330,kind:"flower"},{x:2610,y:410,kind:"egg_blue"}],
      malwares:[{x:400,y:480,vx:260},{x:925,y:480,vx:-270},{x:1450,y:480,vx:270},{x:1975,y:480,vx:-260},{x:2490,y:480,vx:265},{x:3060,y:480,vx:-260}], extraMid:true },
    { name:"Nível 15 — Herói da Páscoa! 🏆",  theme:4, quizTheme:"portugal",  worldW:3600, spawn:{x:120,y:460}, doorX:3300,
      platforms:[{x:0,y:520,w:460,h:40},{x:545,y:460,w:155,h:26},{x:790,y:385,w:148,h:26},{x:1030,y:310,w:142,h:26},{x:1265,y:235,w:138,h:26},{x:1495,y:160,w:136,h:26},{x:1725,y:235,w:142,h:26},{x:1965,y:310,w:148,h:26},{x:2215,y:385,w:155,h:26},{x:2475,y:460,w:158,h:26},{x:2750,y:380,w:150,h:26},{x:3020,y:460,w:155,h:26},{x:3200,y:520,w:700,h:40}],
      items:[{x:545,y:410,kind:"egg_pink"},{x:1030,y:260,kind:"flower"},{x:1265,y:185,kind:"egg_gold"},{x:1495,y:110,kind:"basket"},{x:1725,y:185,kind:"egg_gold"},{x:2215,y:335,kind:"flower"},{x:2750,y:330,kind:"egg_blue"},{x:3020,y:410,kind:"heart"}],
      malwares:[{x:400,y:480,vx:268},{x:890,y:480,vx:-278},{x:1380,y:480,vx:278},{x:1870,y:480,vx:-268},{x:2360,y:480,vx:272},{x:2850,y:480,vx:-268},{x:3380,y:480,vx:262}], extraMid:true },
  ];

  // ===== Phaser =====
  let sceneRef = null, currentLevel = 0;
  let bgGraphics = null, hillsGraphics = null, groundGraphics = null, decorGraphics = null;
  let clouds = [], butterflies = [], petalEmitter = null;
  let player, platforms, itemsGroup, malwareGroup, door;
  let cursors, keySpace;
  let hudText, scoreText, lifeText, tipText, eggCountText;
  let progressBg, progressFill;
  let pauseOverlayGfx = null, pauseLabel = null, pauseVanImg = null;
  let shadowGfx = null;
  let score = 0, lives = 3, livesLostThisLevel = 0;
  const MAX_LIVES = 5;
  let touch = { left: false, right: false, jump: false };
  let awaitingQuiz = false, awaitingStory = false;
  let powered = false, poweredTimer = null, invuln = false;
  let eggsCollected = 0, eggsTotal = 0;
  const GRAVITY = 1100;

  const config = {
    type: Phaser.AUTO,
    resolution: window.devicePixelRatio || 1,
    width: 960, height: 540,
    parent: "game",
    backgroundColor: "#87ceeb",
    physics: { default: "arcade", arcade: { gravity: { y: GRAVITY }, debug: false, overlapBias: 12, tileBias: 32 } },
    scale: { mode: Phaser.Scale.ENVELOP, autoCenter: Phaser.Scale.CENTER_BOTH },
    scene: { create, update }
  };

  const game = new Phaser.Game(config);
  window.__pascoa_game = game;

  // ============================================================
  //  CREATE
  // ============================================================
  function create() {
    sceneRef = this;
    cursors  = this.input.keyboard.createCursorKeys();
    keySpace = this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.SPACE);

    this.physics.world.setBounds(0, 0, 2600, 540);
    this.cameras.main.setBounds(0, 0, 2600, 540);

    makeTextures(this);
    initBackground(this);

    // Sombra jogador
    shadowGfx = this.add.graphics().setDepth(1);

    // HUD (mesmo estilo do original)
    hudText      = this.add.text(14, 12, "", { fontSize: "18px", fontStyle: "900", color: "#14532d", stroke: "#fffde7", strokeThickness: 3 }).setScrollFactor(0).setDepth(100);
    scoreText    = this.add.text(14, 36, "", { fontSize: "16px", fontStyle: "900", color: "#14532d", stroke: "#fffde7", strokeThickness: 3 }).setScrollFactor(0).setDepth(100);
    lifeText     = this.add.text(14, 58, "", { fontSize: "16px", fontStyle: "900", color: "#991b1b", stroke: "#fffde7", strokeThickness: 3 }).setScrollFactor(0).setDepth(100);
    tipText      = this.add.text(14, 80, "", { fontSize: "14px", fontStyle: "800", color: "#166534", stroke: "#fffde7", strokeThickness: 2 }).setScrollFactor(0).setDepth(100);
    eggCountText = this.add.text(14,100, "", { fontSize: "13px", fontStyle: "800", color: "#92400e", stroke: "#fffde7", strokeThickness: 2 }).setScrollFactor(0).setDepth(100);

    // Barra de progresso
    progressBg   = this.add.graphics().setScrollFactor(0).setDepth(100);
    progressFill = this.add.graphics().setScrollFactor(0).setDepth(100);
    progressBg.fillStyle(0x000000, 0.15);
    progressBg.fillRoundedRect(8, 116, 230, 9, 4);

    // Ecrã de pausa
    pauseOverlayGfx = this.add.graphics().setScrollFactor(0).setDepth(500);
    pauseVanImg  = this.add.image(480, 240, "vanberto_open").setScrollFactor(0).setDepth(501).setScale(3).setAlpha(0);
    pauseLabel   = this.add.text(480, 370, "⏸ PAUSA", { fontSize: "48px", fontStyle: "900", color: "#14532d", stroke: "#fffde7", strokeThickness: 7 }).setOrigin(0.5).setScrollFactor(0).setDepth(501).setAlpha(0);

    // Grupos física
    platforms    = this.physics.add.staticGroup();
    itemsGroup   = this.physics.add.group({ allowGravity: false });
    malwareGroup = this.physics.add.group();

    player = this.physics.add.sprite(120, 460, "vanberto_open");
    player.setCollideWorldBounds(true);
    player.body.setSize(44, 48);
    player.body.setOffset(26, 40);

    this.physics.add.collider(player, platforms);
    this.physics.add.overlap(player, itemsGroup, onCollectItem, null, this);
    this.physics.add.collider(malwareGroup, platforms);
    this.physics.add.collider(player, malwareGroup, onHitMalware, null, this);

    this.cameras.main.startFollow(player, true, 0.08, 0.08);
    this.cameras.main.setDeadzone(140, 90);

    createTouchInput(this);
    loadGame();
    btnMute.textContent = muted ? "🔇 Som: OFF" : "🔊 Som: ON";
    loadLevel(this, currentLevel || 0);
    scheduleBlink(this);

    // Controlos professor
    if (btnPause && btnRestart) {
      btnPause.onclick = () => {
        if (!sceneRef) return;
        pausedByTeacher = !pausedByTeacher;
        if (pausedByTeacher) {
          sceneRef.physics.pause();
          btnPause.textContent = "▶ Continuar";
          showPauseScreen(true);
        } else {
          if (!awaitingQuiz && startOverlay.classList.contains("hidden") && historyOverlay.classList.contains("hidden"))
            sceneRef.physics.resume();
          btnPause.textContent = "⏸ Pausa";
          showPauseScreen(false);
        }
      };
      btnRestart.onclick = () => {
        if (!sceneRef) return;
        pausedByTeacher = false;
        btnPause.textContent = "⏸ Pausa";
        showPauseScreen(false);
        quizOverlay.classList.add("hidden");
        btnCloseQuiz.classList.add("hidden");
        awaitingQuiz = false;
        historyOverlay.classList.add("hidden");
        touch.left = touch.right = touch.jump = false;
        sceneRef.physics.resume();
        loadLevel(sceneRef, currentLevel);
        saveGame();
      };
    }

    window.addEventListener("keydown", (e) => {
      if (e.key?.toLowerCase() === "h") {
        highContrast = !highContrast;
        document.body.classList.toggle("high-contrast", highContrast);
        saveGame();
        tipText.setText(highContrast ? "🌗 Alto contraste: ON" : "🌗 Alto contraste: OFF");
      }
    });
  }

  function showPauseScreen(on) {
    if (!pauseOverlayGfx) return;
    if (on) {
      pauseOverlayGfx.clear();
      pauseOverlayGfx.fillStyle(0x000000, 0.55);
      pauseOverlayGfx.fillRect(0, 0, 960, 540);
      pauseVanImg.setAlpha(1);
      sceneRef.tweens.add({ targets: pauseVanImg, angle: { from: -6, to: 6 }, duration: 900, yoyo: true, repeat: -1, ease: "Sine.easeInOut" });
      pauseLabel.setAlpha(1);
    } else {
      pauseOverlayGfx.clear();
      pauseVanImg.setAlpha(0);
      pauseLabel.setAlpha(0);
      sceneRef.tweens.killTweensOf(pauseVanImg);
      pauseVanImg.setAngle(0);
    }
  }

  // ============================================================
  //  UPDATE
  // ============================================================
  function update() {
    if (awaitingQuiz || !startOverlay.classList.contains("hidden") || !historyOverlay.classList.contains("hidden")) {
      player.setVelocityX(0);
      applyVanBertoTexture(sceneRef);
      updateShadow();
      return;
    }

    const speed = powered ? 320 : 280;
    const leftDown  = cursors.left.isDown  || touch.left;
    const rightDown = cursors.right.isDown || touch.right;
    const jumpDown  = cursors.up.isDown || keySpace.isDown || touch.jump;

    if (leftDown && !rightDown) {
      player.setVelocityX(-speed); player.setFlipX(true);  player.setAngle(-2);
    } else if (rightDown && !leftDown) {
      player.setVelocityX(speed);  player.setFlipX(false); player.setAngle(2);
    } else {
      player.setVelocityX(0); player.setAngle(0);
    }
    player.setScale(powered ? 1.18 : 1.0);

    if (jumpDown && player.body.blocked.down) {
      player.setVelocityY(powered ? -680 : -650);
      ensureAudio(); SFX.jump();
      touch.jump = false;
      sceneRef.tweens.add({ targets: player, scaleY: powered ? 1.26 : 1.11, scaleX: powered ? 1.11 : 0.95, duration: 120, yoyo: true });
    }

    applyVanBertoTexture(sceneRef);
    updateShadow();

    // Borboletas
    butterflies.forEach(b => {
      b.x += b.vx;
      b.y += Math.sin(b.x * 0.012 + b.phase) * 0.65;
      b.t += 0.1;
      drawButterfly(b.gfx, b.x, b.y, b.c1, b.c2, b.t);
      const L = LEVELS[currentLevel];
      if (b.x > L.worldW + 80) b.x = -60;
      if (b.x < -80) b.x = L.worldW + 60;
    });

    malwareGroup.getChildren().forEach(m => {
      if (m.body.blocked.left)  m.setVelocityX( Math.abs(m.body.velocity.x));
      if (m.body.blocked.right) m.setVelocityX(-Math.abs(m.body.velocity.x));
      m.rotation += 0.022;
    });
  }

  function updateShadow() {
    if (!shadowGfx || !player) return;
    shadowGfx.clear();
    const px = player.x, py = player.y;
    let groundY = 520;
    platforms.getChildren().forEach(p => {
      if (!p.body) return;
      if (px >= p.body.left && px <= p.body.right && p.body.top > py && p.body.top < groundY)
        groundY = p.body.top;
    });
    const dist  = Math.max(0, groundY - py);
    const alpha = Math.max(0, 0.32 - dist * 0.001);
    const sc    = Math.max(0.3, 1 - dist * 0.003);
    shadowGfx.fillStyle(0x000000, alpha);
    shadowGfx.fillEllipse(player.x, groundY + 2, 44 * sc, 10 * sc);
  }

  // ===== Borboletas =====
  function spawnButterflies(scene, worldW) {
    butterflies.forEach(b => b.gfx.destroy());
    butterflies = [];
    const cols = [0xf9a8d4, 0xc4b5fd, 0xfde68a, 0x86efac, 0x93c5fd, 0xfda4af];
    const count = 4 + (currentLevel % 3);
    for (let i = 0; i < count; i++) {
      const gfx = scene.add.graphics().setDepth(-5);
      const bx  = Math.random() * worldW;
      const by  = 80 + Math.random() * 280;
      const vx  = (Math.random() < 0.5 ? 1 : -1) * (0.4 + Math.random() * 0.5);
      butterflies.push({ gfx, x: bx, y: by, vx, c1: cols[i % cols.length], c2: cols[(i + 2) % cols.length], phase: Math.random() * Math.PI * 2, t: 0 });
    }
  }

  function drawButterfly(gfx, x, y, c1, c2, t) {
    gfx.clear();
    const f = Math.abs(Math.sin(t * 3));
    gfx.fillStyle(c1, 0.72);
    gfx.fillEllipse(x - 9 * f, y - 3, 16 * f + 2, 11);
    gfx.fillEllipse(x - 7 * f, y + 4, 11 * f + 2, 8);
    gfx.fillStyle(c2, 0.72);
    gfx.fillEllipse(x + 9 * f, y - 3, 16 * f + 2, 11);
    gfx.fillEllipse(x + 7 * f, y + 4, 11 * f + 2, 8);
    gfx.fillStyle(0x1a2e0a, 0.65);
    gfx.fillEllipse(x, y, 3, 14);
  }

  // ===== Pétalas =====
  function startPetals(scene, worldW) {
    if (petalEmitter) { petalEmitter.stop(); petalEmitter.destroy(); }
    petalEmitter = scene.add.particles(0, 0, "petal", {
      x: { min: 0, max: worldW }, y: -10,
      speedX: { min: -12, max: 12 }, speedY: { min: 18, max: 42 },
      rotate: { min: 0, max: 360 }, lifespan: { min: 5000, max: 9000 },
      frequency: 380, quantity: 1, alpha: { start: 0.7, end: 0 },
      scale: { min: 0.6, max: 1.2 }, gravityY: 0
    }).setDepth(-3);
  }

  // ===== Dificuldade =====
  function difficultyFactor(idx) {
    let f = 1 + idx * 0.035;
    if (idx >= 10) f += 0.18 + (idx - 10) * 0.04;
    return Math.min(2.2, f);
  }

  // ===== Carregar Nível =====
  function loadLevel(scene, idx) {
    currentLevel = idx;
    const L = LEVELS[currentLevel];
    const T = THEMES[L.theme % THEMES.length];

    scene.physics.world.setBounds(0, 0, L.worldW, 540);
    scene.cameras.main.setBounds(0, 0, L.worldW, 540);

    platforms.clear(true, true);
    itemsGroup.clear(true, true);
    malwareGroup.clear(true, true);
    if (door) door.destroy();

    awaitingQuiz = false; invuln = false;
    clearPower(scene);
    livesLostThisLevel = 0;

    // contar ovos
    eggsCollected = 0;
    eggsTotal = L.items.filter(it => it.kind.startsWith("egg")).length;
    updateHUD(L);
    applyBackground(scene, L.theme % THEMES.length, L.worldW);

    // Plataformas
    L.platforms.forEach(p => {
      const plat = platforms.create(p.x, p.y, "platform_grass");
      plat.displayWidth = p.w; plat.displayHeight = p.h;
      plat.refreshBody(); plat.setTint(T.platTint);
      if (plat.body) { plat.body.checkCollision.left = false; plat.body.checkCollision.right = false; }
    });

    // Porta
    door = scene.physics.add.staticSprite(L.doorX, 430, "door_easter");
    door.setTint(T.doorTint);
    scene.physics.add.overlap(player, door, () => tryOpenDoor(scene), null, scene);
    scene.tweens.add({ targets: door, alpha: { from: 1, to: 0.75 }, duration: 700, yoyo: true, repeat: -1 });

    // Itens
    const keyMap = { egg_blue:"item_egg_blue", egg_yellow:"item_egg_yellow", egg_pink:"item_egg_pink", egg_gold:"item_egg_gold", flower:"item_flower", basket:"item_basket", heart:"item_heart" };
    L.items.forEach(it => {
      // sombra
      const shadow = scene.add.ellipse(it.x, it.y + 22, 32, 8, 0x000000, 0.18).setDepth(1);
      scene.tweens.add({ targets: shadow, scaleX: { from: 1, to: 0.7 }, alpha: { from: 0.18, to: 0.08 }, duration: 920, yoyo: true, repeat: -1, ease: "Sine.easeInOut" });

      const obj = itemsGroup.create(it.x, it.y, keyMap[it.kind] || "item_egg_blue");
      obj.setDepth(2);
      scene.tweens.add({ targets: obj, y: obj.y - 8, duration: 920, yoyo: true, repeat: -1, ease: "Sine.easeInOut" });
      obj.setData("kind", it.kind);
      obj.setData("shadow", shadow);
    });

    // Vírus
    const df = difficultyFactor(currentLevel);
    L.malwares.forEach(m => spawnVirus(scene, m.x, m.y ?? 480, m.vx, df));
    if (L.platforms.length >= 5) {
      const mid = L.platforms[Math.floor(L.platforms.length / 2)];
      spawnVirus(scene, mid.x, mid.y - 60, (currentLevel % 2 === 0) ? 170 : -170, df);
      if (currentLevel >= 10) { const q = L.platforms[Math.floor(L.platforms.length / 4)]; spawnVirus(scene, q.x, q.y - 60, (currentLevel % 2 === 0) ? -185 : 185, df); }
      if (currentLevel >= 12) { const t = L.platforms[Math.floor(L.platforms.length * 0.75)]; spawnVirus(scene, t.x, t.y - 60, (currentLevel % 2 === 0) ? 200 : -200, df); }
    }

    // Borboletas + pétalas
    spawnButterflies(scene, L.worldW);
    startPetals(scene, L.worldW);

    // Animação de entrada
    player.setPosition(-60, L.spawn.y);
    player.setVelocity(400, 0);
    touch.left = touch.right = touch.jump = false;
    scene.time.delayedCall(580, () => {
      player.setPosition(L.spawn.x, L.spawn.y);
      player.setVelocity(0, 0);
      snapPlayerToGround();
      player.setVelocityY(-300);
      scene.tweens.add({ targets: player, scaleX: { from: 0.85, to: 1 }, scaleY: { from: 1.15, to: 1 }, duration: 220, ease: "Bounce.easeOut" });
    });

    tipText.setText(currentLevel >= 10 ? "⚠️ Vírus mais rápidos a partir daqui — cuidado!" : "🎯 Apanha ovos, flores e cestas · chega à 🌻 porta!");
    scene.cameras.main.flash(200, 200, 255, 200);
    ensureAudio(); SFX.door();
    saveGame();
  }

  function spawnVirus(scene, x, y, vx, df) {
    const keys = ["virus_round", "virus_spike", "virus_bug"];
    const v = malwareGroup.create(x, y, keys[Math.floor(Math.random() * keys.length)]);
    v.setCollideWorldBounds(true); v.setBounce(1);
    v.setVelocityX(Math.round(vx * df));
    v.body.setSize(52, 52, true); v.setDepth(2);
    scene.tweens.add({ targets: v, scaleX: { from: 1.05, to: 1.22 }, scaleY: { from: 1.0, to: 1.14 }, duration: 430, yoyo: true, repeat: -1 });
  }

  function updateHUD(L) {
    hudText.setText(`🤖 VanBerto's — ${L.name}   (${currentLevel + 1}/${LEVELS.length})`);
    scoreText.setText(`⭐ Pontos: ${score}`);
    lifeText.setText(`❤️ Vidas: ${lives}`);
    eggCountText.setText(`🥚 Ovos: ${eggsCollected}/${eggsTotal}`);
    if (progressFill) {
      progressFill.clear();
      const pct = (currentLevel + 1) / LEVELS.length;
      progressFill.fillStyle(0x22c55e, 0.85);
      progressFill.fillRoundedRect(8, 116, Math.max(6, Math.round(230 * pct)), 9, 4);
    }
  }

  function snapPlayerToGround() {
    if (!player?.body || !platforms) return;
    player.body.updateFromGameObject();
    const pb = player.body;
    let best = null, bestTop = Infinity;
    platforms.getChildren().forEach(p => {
      if (!p.body) return;
      if (pb.right > p.body.left && pb.left < p.body.right) {
        const top = p.body.top;
        if (top >= pb.bottom - 2 && top < bestTop) { bestTop = top; best = p; }
      }
    });
    if (best) { const dy = pb.bottom - (best.body.top - 1); player.setVelocity(0, 0); player.y -= dy; player.body.updateFromGameObject(); }
  }

  // ===== Porta + Quiz =====
  function tryOpenDoor(scene) {
    if (awaitingQuiz) return;
    awaitingQuiz = true; snapPlayerToGround();
    scene.physics.pause(); ensureAudio(); SFX.door();
    lastQuizTheme = LEVELS[currentLevel].quizTheme;
    showQuiz(pickQuizForLevel(currentLevel, LEVELS[currentLevel].quizTheme), (ok) => {
      if (ok) { ensureAudio(); if (currentLevel === LEVELS.length - 1) SFX.finalWin(); else SFX.win(); nextLevel(scene); }
      else { scene.physics.resume(); awaitingQuiz = false; }
    });
  }

  function nextLevel(scene) {
    const next = currentLevel + 1;
    quizOverlay.classList.add("hidden"); btnCloseQuiz.classList.add("hidden");
    awaitingQuiz = false;

    // Animação de vitória — porta abre + VanBerto's salta e gira de alegria
    if (door) {
      scene.tweens.add({ targets: door, scaleX: 1.6, scaleY: 1.1, alpha: 0,
        duration: 400, ease: "Back.easeIn" });
    }
    player.setVelocityY(-500);
    scene.tweens.add({
      targets: player, angle: 360, duration: 600,
      ease: "Sine.easeInOut",
      onComplete: () => { player.setAngle(0); scene.physics.resume(); }
    });
    // partículas de celebração
    const burst = scene.add.particles(0, 0, "spark_egg", {
      x: player.x, y: player.y - 20,
      speed: { min: 100, max: 280 }, lifespan: 600, quantity: 35,
      scale: { start: 1.2, end: 0 }, gravityY: 400,
      angle: { min: 0, max: 360 }
    });
    scene.time.delayedCall(400, () => burst.destroy());

    // Bónus por nível perfeito (sem perder vidas)
    if (livesLostThisLevel === 0) {
      score += 50;
      bonusStars.textContent = "⭐⭐⭐\n+50 Nível Perfeito!";
      bonusStars.classList.add("show");
      setTimeout(() => bonusStars.classList.remove("show"), 2000);
    }
    livesLostThisLevel = 0;

    // Aguarda a animação antes de avançar
    scene.time.delayedCall(700, () => {
      if (next >= LEVELS.length) {
        showVictoryScreen(scene);
        return;
      }
      score += 100; scoreText.setText(`⭐ Pontos: ${score}`);
      showFloat(scene, player.x, player.y - 80, "+100 ⭐", "#facc15");
      showHistory(next, () => loadLevel(scene, next));
      saveGame();
    });
  }

  function showVictoryScreen(scene) {
    // Chuva de ovos e flores no ecrã de vitória
    const rain = scene.add.particles(0, 0, "spark_egg", {
      x: { min: 0, max: 960 }, y: -20,
      speedX: { min: -30, max: 30 }, speedY: { min: 60, max: 140 },
      lifespan: 4000, frequency: 80, quantity: 2,
      scale: { min: 0.8, max: 1.4 }, rotate: { min: 0, max: 360 }, alpha: { start: 1, end: 0 },
      gravityY: 20
    }).setScrollFactor(0).setDepth(502);

    quizOverlay.classList.remove("hidden");
    const nome = playerName ? `🎉 Parabéns, ${playerName}!` : "🎉 Parabéns, Herói da Páscoa!";
    quizQuestion.textContent = nome + " Missão concluída!";
    quizAnswers.innerHTML = "";
    if (quizExplanation) { quizExplanation.textContent = ""; quizExplanation.classList.add("hidden"); }
    const pct = quizStats.total ? Math.round((quizStats.correct / quizStats.total) * 100) : 0;
    let medal = "🥉 Bronze — missão concluída!";
    if (score > 150) medal = "🥈 Prata — muito bem!";
    if (score > 250) medal = "🥇 Ouro — excelente!";
    const master = (!quizStats.everWrong && quizStats.total > 0) ? "\n⭐ Mestre da Páscoa — acertaste tudo!" : "";
    quizFeedback.textContent = `Pontuação final: ${score} ⭐\nRespostas certas: ${quizStats.correct}/${quizStats.total} (${pct}%)\n${medal}${master}`;
    quizFeedback.style.color = "#14532d";
    btnCloseQuiz.classList.remove("hidden"); btnCloseQuiz.textContent = "🐣 Jogar de novo";
    btnCloseQuiz.onclick = () => {
      rain.destroy();
      quizOverlay.classList.add("hidden"); btnCloseQuiz.classList.add("hidden");
      score = 0; lives = 3; livesLostThisLevel = 0; resetQuizStats();
      Object.keys(usedQuizByLevel).forEach(k => usedQuizByLevel[k].clear());
      scoreText.setText(`⭐ Pontos: ${score}`); lifeText.setText(`❤️ Vidas: ${lives}`);
      loadLevel(scene, 0); saveGame();
    };
  }

  function showQuiz(quiz, done) {
    quizOverlay.classList.remove("hidden");
    quizQuestion.textContent = quiz.q + " ❓";
    quizAnswers.innerHTML = ""; quizFeedback.textContent = ""; quizFeedback.style.color = "#14532d";
    quizExplanation.textContent = ""; quizExplanation.classList.add("hidden");
    btnCloseQuiz.classList.add("hidden");

    // Embaralhar e limitar a 3 opções: 1 certa + 2 erradas
    const correct = quiz.a.filter(x => x.ok);
    const wrong   = quiz.a.filter(x => !x.ok);
    // embaralhar erradas e pegar 2 (ou 1 se só houver 1)
    for (let i = wrong.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [wrong[i], wrong[j]] = [wrong[j], wrong[i]]; }
    const opts = [...correct.slice(0, 1), ...wrong.slice(0, 2)];
    // embaralhar as 3 opções
    for (let i = opts.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [opts[i], opts[j]] = [opts[j], opts[i]]; }

    let answered = false;
    opts.forEach(ans => {
      const b = document.createElement("button");
      b.className = "btn";
      b.textContent = ans.t;
      b.onclick = () => {
        if (answered) return;
        answered = true;
        ensureAudio(); quizStats.total += 1;

        // Marcar visualmente todas as opções
        quizAnswers.querySelectorAll(".btn").forEach(btn => {
          btn.disabled = true;
          if (btn.textContent === correct[0].t) {
            btn.style.background = "#86efac"; btn.style.borderColor = "#166534";
          } else if (btn === b && !ans.ok) {
            btn.style.background = "#fca5a5"; btn.style.borderColor = "#991b1b";
          }
        });

        if (ans.ok) {
          quizStats.correct += 1;
          quizFeedback.textContent = "✅ Muito bem!"; quizFeedback.style.color = "#166534";
          // Mostrar explicação curta
          if (quiz.exp) {
            quizExplanation.textContent = "💡 " + quiz.exp;
            quizExplanation.classList.remove("hidden");
          }
          if (sceneRef && player) showFloat(sceneRef, player.x, player.y - 90, pickPraise(), "#22c55e");
          SFX.coin();
          setTimeout(() => { quizOverlay.classList.add("hidden"); done(true); }, quiz.exp ? 1800 : 900);
        } else {
          quizStats.everWrong = true;
          quizFeedback.textContent = "❌ Quase! " + (QUIZ_TIPS[lastQuizTheme] || "Pensa bem antes de responder!");
          quizFeedback.style.color = "#991b1b";
          // Mostrar explicação mesmo quando erra
          if (quiz.exp) {
            quizExplanation.textContent = "💡 " + quiz.exp;
            quizExplanation.classList.remove("hidden");
          }
          SFX.hit();
          btnCloseQuiz.classList.remove("hidden"); btnCloseQuiz.textContent = "Continuar";
          btnCloseQuiz.onclick = () => { quizOverlay.classList.add("hidden"); btnCloseQuiz.classList.add("hidden"); done(false); };
        }
      };
      quizAnswers.appendChild(b);
    });
  }

  // ===== Itens =====
  const ITEM_LABELS = {
    egg_blue:   { label: "🥚 Ovo Azul +10",    color: "#3b82f6" },
    egg_yellow: { label: "🥚 Ovo Amarelo +10",  color: "#d97706" },
    egg_pink:   { label: "🥚 Ovo Rosa +10",     color: "#ec4899" },
    egg_gold:   { label: "✨ Ovo Dourado! SUPER", color: "#b45309" },
    flower:     { label: "🌸 Flor +10",          color: "#db2777" },
    basket:     { label: "🧺 Cesta +10",         color: "#92400e" },
    heart:      { label: "❤️ +1 Vida!",          color: "#e11d48" }
  };

  function onCollectItem(playerObj, itemObj) {
    const kind   = itemObj.getData("kind");
    const shadow = itemObj.getData("shadow");
    if (shadow) shadow.destroy();
    itemObj.destroy();
    score += 10; scoreText.setText(`⭐ Pontos: ${score}`);
    const lbl = ITEM_LABELS[kind] || { label: "+10 ⭐", color: "#facc15" };
    showFloat(sceneRef, playerObj.x, playerObj.y - 68, lbl.label, lbl.color);
    if (Math.random() < 0.35) showFloat(sceneRef, playerObj.x, playerObj.y - 100, pickPraise(), "#22c55e");
    ensureAudio(); SFX.coin();
    const p = sceneRef.add.particles(0, 0, "spark_egg", { x: playerObj.x, y: playerObj.y, speed: { min: 50, max: 170 }, lifespan: 370, quantity: 14, scale: { start: 0.9, end: 0 }, gravityY: 400 });
    sceneRef.time.delayedCall(260, () => p.destroy());
    if (kind.startsWith("egg")) { eggsCollected = Math.min(eggsCollected + 1, eggsTotal); eggCountText.setText(`🥚 Ovos: ${eggsCollected}/${eggsTotal}`); }
    if (kind === "egg_gold") { givePower(sceneRef); tipText.setText("✨ SUPER MODO: VanBerto's ficou maior e protegido!"); }
    if (kind === "heart") {
      if (lives < MAX_LIVES) { lives += 1; lifeText.setText(`❤️ Vidas: ${lives}`); ensureAudio(); SFX.life(); tipText.setText("❤️ Ganhaste uma vida extra!"); }
      else { showFloat(sceneRef, playerObj.x, playerObj.y - 100, "❤️ MÁXIMO!", "#fb7185"); }
    }
    saveGame();
  }

  function onHitMalware() {
    if (invuln) return;
    ensureAudio(); SFX.hit();

    // Flash vermelho no ecrã
    hitFlash.classList.add("active");
    setTimeout(() => hitFlash.classList.remove("active"), 200);

    if (powered) { clearPower(sceneRef); setInvuln(sceneRef, 800); tipText.setText("🛡️ Super modo usado! Cuidado."); return; }
    lives -= 1; lifeText.setText(`❤️ Vidas: ${lives}`);
    livesLostThisLevel++;
    sceneRef.cameras.main.shake(120, 0.006);
    setInvuln(sceneRef, 1200);
    const L = LEVELS[currentLevel];
    touch.left = touch.right = touch.jump = false;
    player.setVelocity(0, 0); player.setPosition(L.spawn.x, L.spawn.y); snapPlayerToGround();
    if (lives <= 0) {
      lives = 3; score = 0; resetQuizStats(); livesLostThisLevel = 0;
      Object.keys(usedQuizByLevel).forEach(k => usedQuizByLevel[k].clear());
      scoreText.setText(`⭐ Pontos: ${score}`); lifeText.setText(`❤️ Vidas: ${lives}`);
      tipText.setText("🔁 Ficaste sem vidas. Volta ao Nível 1! 💪");
      loadLevel(sceneRef, 0);
    }
    saveGame();
  }

  function setInvuln(scene, ms) {
    invuln = true;
    const tw = scene.tweens.add({ targets: player, alpha: { from: 1, to: 0.35 }, duration: 80, yoyo: true, repeat: Math.floor(ms / 160) });
    scene.time.delayedCall(ms, () => { invuln = false; player.setAlpha(1); tw.stop(); });
  }

  function givePower(scene) {
    powered = true; ensureAudio(); SFX.power();
    player.setTint(0xffffff);
    scene.tweens.add({ targets: player, scaleX: 1.35, scaleY: 1.35, duration: 140, yoyo: true, repeat: 1 });
    if (poweredTimer) poweredTimer.remove(false);
    const base = currentLevel >= 10 ? 5200 : 7000;
    poweredTimer = scene.time.delayedCall(base, () => { clearPower(scene); tipText.setText("🎯 Apanha ovos e chega à porta!"); });
  }

  function clearPower(scene) {
    powered = false;
    if (poweredTimer) { poweredTimer.remove(false); poweredTimer = null; }
    if (player) player.clearTint();
  }

  // ===== Touch (igual ao original) =====
  function createTouchInput(scene) {
    let downAt = 0;
    const TAP_MS = 190;
    scene.input.on("pointerdown", (p) => { ensureAudio(); downAt = scene.time.now; touch.left = p.x < scene.scale.width / 2; touch.right = !touch.left; });
    scene.input.on("pointerup",   ()  => { const held = scene.time.now - downAt; touch.left = false; touch.right = false; if (held <= TAP_MS) touch.jump = true; });
    scene.input.on("pointerout",  ()  => { touch.left = false; touch.right = false; touch.jump = false; });
  }

  // ===== VanBerto animação (igual ao original) =====
  function scheduleBlink(scene) {
    const blinkOnce = () => {
      if (!player) return;
      player.setTexture("vanberto_blink");
      scene.time.delayedCall(120, () => { if (player) applyVanBertoTexture(scene); });
      scene.time.delayedCall(2200 + Math.floor(Math.random() * 2600), blinkOnce);
    };
    scene.time.delayedCall(1800, blinkOnce);
  }

  function applyVanBertoTexture(scene) {
    if (!player || !player.body) return;
    if (awaitingQuiz || !startOverlay.classList.contains("hidden") || !historyOverlay.classList.contains("hidden")) {
      if (player.texture.key !== "vanberto_open") player.setTexture("vanberto_open");
      return;
    }
    const onGround = !!player.body.blocked.down;
    const moving   = Math.abs(player.body.velocity.x) > 5;
    if (onGround && moving) {
      const step = Math.floor(scene.time.now / 140) % 2;
      const tex  = step === 0 ? "vanberto_walk1" : "vanberto_walk2";
      if (player.texture.key !== tex) player.setTexture(tex);
    } else {
      if (player.texture.key !== "vanberto_open") player.setTexture("vanberto_open");
    }
  }

  // ============================================================
  //  TEXTURAS
  // ============================================================
  function makeTextures(scene) {
    makePlatformTexture(scene);
    makeDoorTexture(scene);
    makeVirusTextures(scene);
    makeSparkTexture(scene);
    makePetalTexture(scene);
    makeItemTextures(scene);
    makeVanBertoTexture(scene, "vanberto_open",  false, -1);
    makeVanBertoTexture(scene, "vanberto_blink", true,  -1);
    makeVanBertoTexture(scene, "vanberto_walk1", false,  0);
    makeVanBertoTexture(scene, "vanberto_walk2", false,  1);
  }

  // Plataforma com relva e flores no topo
  function makePlatformTexture(scene) {
    if (scene.textures.exists("platform_grass")) return;
    const g = scene.make.graphics({ x: 0, y: 0, add: false });
    // terra
    g.fillStyle(0x166534, 1);
    g.fillRoundedRect(0, 4, 100, 20, 6);
    // relva topo
    g.fillStyle(0x22c55e, 1);
    g.fillRoundedRect(0, 0, 100, 10, 5);
    // brilho
    g.fillStyle(0x86efac, 0.5);
    g.fillRoundedRect(4, 1, 92, 4, 3);
    // contorno
    g.lineStyle(2.5, 0x14532d, 1);
    g.strokeRoundedRect(0, 0, 100, 24, 6);
    g.generateTexture("platform_grass", 100, 24);
    g.destroy();
  }

  // Porta Páscoa
  function makeDoorTexture(scene) {
    if (scene.textures.exists("door_easter")) return;
    const w = 64, h = 82;
    const tex = scene.textures.createCanvas("door_easter", w, h);
    const ctx = tex.getContext();
    // corpo
    rrFill(ctx, 4, 2, 56, 78, 10, "#4ade80");
    ctx.strokeStyle = "#14532d"; ctx.lineWidth = 3.5;
    rrPath(ctx, 4, 2, 56, 78, 10); ctx.stroke();
    // painel interior
    rrFill(ctx, 10, 8, 44, 50, 7, "#86efac");
    // arco topo
    ctx.beginPath(); ctx.arc(32, 20, 16, Math.PI, 0);
    ctx.strokeStyle = "#fde047"; ctx.lineWidth = 3; ctx.stroke();
    // 3 mini ovos
    drawMiniEgg(ctx, 20, 34, "#f87171");
    drawMiniEgg(ctx, 32, 34, "#fbbf24");
    drawMiniEgg(ctx, 44, 34, "#818cf8");
    // girassol
    ctx.font = "18px Apple Color Emoji, Segoe UI Emoji, sans-serif";
    ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.fillText("🌻", 32, 60);
    // maçaneta
    ctx.beginPath(); ctx.arc(47, 41, 5, 0, Math.PI * 2);
    ctx.fillStyle = "#fbbf24"; ctx.fill();
    ctx.strokeStyle = "#92400e"; ctx.lineWidth = 1.5; ctx.stroke();
    tex.refresh();
  }

  function drawMiniEgg(ctx, cx, cy, color) {
    ctx.save();
    ctx.beginPath(); ctx.ellipse(cx, cy, 5, 7, 0, 0, Math.PI * 2);
    ctx.fillStyle = color; ctx.fill();
    ctx.strokeStyle = "rgba(0,0,0,0.25)"; ctx.lineWidth = 1; ctx.stroke();
    ctx.strokeStyle = "rgba(255,255,255,0.5)"; ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.moveTo(cx - 2, cy - 3); ctx.lineTo(cx + 2, cy - 3); ctx.stroke();
    ctx.restore();
  }

  // 3 Vírus coloridos
  function makeVirusTextures(scene) {
    // Redondo (vermelho)
    if (!scene.textures.exists("virus_round")) {
      const tex = scene.textures.createCanvas("virus_round", 60, 60);
      const ctx = tex.getContext();
      const cx = 30, cy = 30;
      ctx.beginPath(); ctx.arc(cx, cy, 28, 0, Math.PI * 2); ctx.fillStyle = "rgba(220,38,38,0.18)"; ctx.fill();
      const gr = ctx.createRadialGradient(cx - 6, cy - 6, 4, cx, cy, 22);
      gr.addColorStop(0, "#fca5a5"); gr.addColorStop(1, "#ef4444");
      ctx.beginPath(); ctx.arc(cx, cy, 22, 0, Math.PI * 2); ctx.fillStyle = gr; ctx.fill();
      ctx.strokeStyle = "#991b1b"; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.arc(cx, cy, 22, 0, Math.PI * 2); ctx.stroke();
      for (let i = 0; i < 8; i++) {
        const a = (Math.PI * 2 * i) / 8;
        const x1 = cx + Math.cos(a) * 22, y1 = cy + Math.sin(a) * 22;
        const x2 = cx + Math.cos(a) * 30, y2 = cy + Math.sin(a) * 30;
        ctx.strokeStyle = "#ef4444"; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
        ctx.beginPath(); ctx.arc(x2, y2, 3, 0, Math.PI * 2); ctx.fillStyle = "#fca5a5"; ctx.fill();
      }
      ctx.fillStyle = "#7f1d1d";
      ctx.beginPath(); ctx.arc(cx - 7, cy - 5, 3.5, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(cx + 7, cy - 5, 3.5, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(cx - 5, cy + 7, 1.5, 0, Math.PI * 2); ctx.fillStyle = "#fca5a5"; ctx.fill();
      ctx.beginPath(); ctx.arc(cx,     cy + 7, 1.5, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(cx + 5, cy + 7, 1.5, 0, Math.PI * 2); ctx.fill();
      tex.refresh();
    }
    // Estrela (laranja)
    if (!scene.textures.exists("virus_spike")) {
      const tex = scene.textures.createCanvas("virus_spike", 60, 60);
      const ctx = tex.getContext();
      const cx = 30, cy = 30, r1 = 24, r2 = 14;
      ctx.beginPath();
      for (let i = 0; i < 20; i++) {
        const a = (Math.PI * 2 * i) / 20 - Math.PI / 2, r = i % 2 === 0 ? r1 : r2;
        if (i === 0) ctx.moveTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
        else ctx.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
      }
      ctx.closePath(); ctx.fillStyle = "#f97316"; ctx.fill();
      ctx.strokeStyle = "#c2410c"; ctx.lineWidth = 2; ctx.stroke();
      ctx.globalAlpha = 0.3; ctx.beginPath(); ctx.arc(cx - 5, cy - 5, 8, 0, Math.PI * 2); ctx.fillStyle = "#fff7ed"; ctx.fill(); ctx.globalAlpha = 1;
      ctx.fillStyle = "#431407";
      ctx.beginPath(); ctx.arc(cx - 6, cy - 3, 3, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(cx + 6, cy - 3, 3, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = "#431407"; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(cx, cy + 7, 4, 0.2, Math.PI - 0.2); ctx.stroke();
      tex.refresh();
    }
    // Bicho (roxo)
    if (!scene.textures.exists("virus_bug")) {
      const tex = scene.textures.createCanvas("virus_bug", 60, 60);
      const ctx = tex.getContext();
      const gr = ctx.createRadialGradient(24, 22, 4, 30, 28, 22);
      gr.addColorStop(0, "#d8b4fe"); gr.addColorStop(1, "#7c3aed");
      ctx.beginPath(); ctx.ellipse(30, 30, 22, 18, 0, 0, Math.PI * 2); ctx.fillStyle = gr; ctx.fill();
      ctx.strokeStyle = "#4c1d95"; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.ellipse(30, 30, 22, 18, 0, 0, Math.PI * 2); ctx.stroke();
      ctx.strokeStyle = "#4c1d95"; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(24, 13); ctx.lineTo(18, 4); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(36, 13); ctx.lineTo(42, 4); ctx.stroke();
      ctx.beginPath(); ctx.arc(18, 4, 3, 0, Math.PI * 2); ctx.fillStyle = "#7c3aed"; ctx.fill();
      ctx.beginPath(); ctx.arc(42, 4, 3, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = "#4c1d95"; ctx.lineWidth = 2;
      for (let i = 0; i < 3; i++) { const y = 22 + i * 10; ctx.beginPath(); ctx.moveTo(8, y); ctx.lineTo(20, y + 2); ctx.stroke(); ctx.beginPath(); ctx.moveTo(52, y); ctx.lineTo(40, y + 2); ctx.stroke(); }
      ctx.fillStyle = "#1e1b4b";
      ctx.beginPath(); ctx.arc(24, 27, 3.5, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(36, 27, 3.5, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "white";
      ctx.beginPath(); ctx.arc(22.5, 25.5, 1.5, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(34.5, 25.5, 1.5, 0, Math.PI * 2); ctx.fill();
      tex.refresh();
    }
  }

  function makeSparkTexture(scene) {
    if (scene.textures.exists("spark_egg")) return;
    const tex = scene.textures.createCanvas("spark_egg", 12, 12);
    const ctx = tex.getContext();
    const gr = ctx.createRadialGradient(6, 6, 1, 6, 6, 6);
    gr.addColorStop(0, "#fef9c3"); gr.addColorStop(0.5, "#fbbf24"); gr.addColorStop(1, "transparent");
    ctx.beginPath(); ctx.arc(6, 6, 6, 0, Math.PI * 2); ctx.fillStyle = gr; ctx.fill();
    tex.refresh();
  }

  function makePetalTexture(scene) {
    if (scene.textures.exists("petal")) return;
    const tex = scene.textures.createCanvas("petal", 14, 10);
    const ctx = tex.getContext();
    const cols = ["#f9a8d4", "#fda4af", "#c4b5fd", "#fde68a", "#86efac", "#93c5fd"];
    const c = cols[Math.floor(Math.random() * cols.length)];
    ctx.beginPath(); ctx.ellipse(7, 5, 6, 4, 0.3, 0, Math.PI * 2);
    ctx.fillStyle = c; ctx.fill();
    ctx.strokeStyle = "rgba(255,255,255,0.4)"; ctx.lineWidth = 1; ctx.stroke();
    tex.refresh();
  }

  function makeItemTextures(scene) {
    makeEggTexture(scene, "item_egg_blue",   "#60a5fa", "#2563eb");
    makeEggTexture(scene, "item_egg_yellow", "#fde68a", "#f59e0b");
    makeEggTexture(scene, "item_egg_pink",   "#fda4af", "#f43f5e");
    makeEggGoldTexture(scene);
    makeFlowerTexture(scene);
    makeBasketTexture(scene);
    makeHeartTexture(scene);
  }

  function makeEggTexture(scene, key, colorLight, colorDark) {
    if (scene.textures.exists(key)) return;
    const tex = scene.textures.createCanvas(key, 48, 58);
    const ctx = tex.getContext();
    ctx.save(); ctx.translate(24, 29); ctx.scale(1, 1.18);
    ctx.beginPath(); ctx.arc(0, 2, 20, 0, Math.PI * 2);
    const gr = ctx.createRadialGradient(-6, -8, 3, 0, 0, 22);
    gr.addColorStop(0, "#ffffff"); gr.addColorStop(0.3, colorLight); gr.addColorStop(1, colorDark);
    ctx.fillStyle = gr; ctx.fill();
    ctx.strokeStyle = "rgba(0,0,0,0.18)"; ctx.lineWidth = 2; ctx.stroke();
    ctx.restore();
    // faixa
    ctx.save(); ctx.beginPath(); ctx.ellipse(24, 31, 19, 23, 0, 0, Math.PI * 2); ctx.clip();
    ctx.fillStyle = "rgba(255,255,255,0.22)"; ctx.fillRect(4, 22, 40, 8); ctx.restore();
    // brilho
    ctx.save(); ctx.beginPath(); ctx.ellipse(19, 20, 6, 4, -0.4, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(255,255,255,0.52)"; ctx.fill(); ctx.restore();
    tex.refresh();
  }

  function makeEggGoldTexture(scene) {
    if (scene.textures.exists("item_egg_gold")) return;
    const tex = scene.textures.createCanvas("item_egg_gold", 52, 62);
    const ctx = tex.getContext();
    ctx.save(); ctx.translate(26, 31); ctx.scale(1, 1.18);
    ctx.beginPath(); ctx.arc(0, 2, 22, 0, Math.PI * 2);
    const gr = ctx.createRadialGradient(-7, -10, 3, 0, 0, 24);
    gr.addColorStop(0, "#fef9c3"); gr.addColorStop(0.3, "#fde047"); gr.addColorStop(0.7, "#f59e0b"); gr.addColorStop(1, "#b45309");
    ctx.fillStyle = gr; ctx.fill(); ctx.strokeStyle = "#78350f"; ctx.lineWidth = 2.5; ctx.stroke(); ctx.restore();
    ctx.fillStyle = "#fffbeb";
    for (let i = 0; i < 5; i++) { const a = (Math.PI * 2 * i) / 5; ctx.beginPath(); ctx.arc(26 + Math.cos(a) * 10, 31 + Math.sin(a) * 12, 2.5, 0, Math.PI * 2); ctx.fill(); }
    ctx.beginPath(); ctx.arc(20, 21, 5, 0, Math.PI * 2); ctx.fillStyle = "rgba(255,255,255,0.55)"; ctx.fill();
    ctx.font = "16px Apple Color Emoji, Segoe UI Emoji, sans-serif";
    ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText("✨", 26, 33);
    tex.refresh();
  }

  function makeFlowerTexture(scene) {
    if (scene.textures.exists("item_flower")) return;
    const tex = scene.textures.createCanvas("item_flower", 50, 50);
    const ctx = tex.getContext();
    const cx = 25, cy = 26;
    const pc = ["#f9a8d4", "#fda4af", "#fb7185", "#fde68a", "#c4b5fd"];
    for (let i = 0; i < 6; i++) {
      const a = (Math.PI * 2 * i) / 6;
      ctx.beginPath(); ctx.ellipse(cx + Math.cos(a) * 11, cy + Math.sin(a) * 11, 8, 5, a, 0, Math.PI * 2);
      ctx.fillStyle = pc[i % pc.length]; ctx.fill();
      ctx.strokeStyle = "rgba(0,0,0,0.12)"; ctx.lineWidth = 1; ctx.stroke();
    }
    const cgr = ctx.createRadialGradient(cx - 2, cy - 2, 2, cx, cy, 9);
    cgr.addColorStop(0, "#fef9c3"); cgr.addColorStop(1, "#fbbf24");
    ctx.beginPath(); ctx.arc(cx, cy, 9, 0, Math.PI * 2); ctx.fillStyle = cgr; ctx.fill();
    ctx.strokeStyle = "#92400e"; ctx.lineWidth = 1.5; ctx.stroke();
    tex.refresh();
  }

  function makeBasketTexture(scene) {
    if (scene.textures.exists("item_basket")) return;
    const tex = scene.textures.createCanvas("item_basket", 54, 52);
    const ctx = tex.getContext();
    ctx.beginPath(); ctx.arc(27, 16, 14, Math.PI, 0); ctx.strokeStyle = "#92400e"; ctx.lineWidth = 4; ctx.stroke();
    ctx.beginPath(); ctx.moveTo(8, 22); ctx.lineTo(46, 22); ctx.arc(27, 22, 23, 0, Math.PI); ctx.closePath();
    const bgr = ctx.createLinearGradient(0, 22, 0, 52); bgr.addColorStop(0, "#fde68a"); bgr.addColorStop(1, "#f59e0b");
    ctx.fillStyle = bgr; ctx.fill(); ctx.strokeStyle = "#92400e"; ctx.lineWidth = 2; ctx.stroke();
    ctx.strokeStyle = "#d97706"; ctx.lineWidth = 1.5;
    for (let i = 1; i < 4; i++) { const y = 22 + i * 7.5; ctx.beginPath(); ctx.moveTo(8 + i * 2, y); ctx.lineTo(46 - i * 2, y); ctx.stroke(); }
    drawMiniEgg(ctx, 17, 32, "#f87171"); drawMiniEgg(ctx, 27, 32, "#86efac"); drawMiniEgg(ctx, 37, 32, "#818cf8");
    tex.refresh();
  }

  function makeHeartTexture(scene) {
    if (scene.textures.exists("item_heart")) return;
    const tex = scene.textures.createCanvas("item_heart", 50, 50);
    const ctx = tex.getContext();
    ctx.beginPath();
    ctx.moveTo(25, 42); ctx.bezierCurveTo(6, 30, 4, 16, 12, 10);
    ctx.bezierCurveTo(17, 6, 22, 8, 25, 13);
    ctx.bezierCurveTo(28, 8, 33, 6, 38, 10);
    ctx.bezierCurveTo(46, 16, 44, 30, 25, 42);
    ctx.closePath();
    const hgr = ctx.createRadialGradient(18, 14, 3, 25, 26, 20);
    hgr.addColorStop(0, "#fecdd3"); hgr.addColorStop(1, "#f43f5e");
    ctx.fillStyle = hgr; ctx.fill(); ctx.strokeStyle = "#9f1239"; ctx.lineWidth = 2; ctx.stroke();
    ctx.beginPath(); ctx.ellipse(18, 16, 5, 3, -0.5, 0, Math.PI * 2); ctx.fillStyle = "rgba(255,255,255,0.45)"; ctx.fill();
    tex.refresh();
  }

  // ===== VanBerto — IDÊNTICO ao original, SEM enfeites =====
  function makeVanBertoTexture(scene, key, blink, step) {
    if (scene.textures.exists(key)) return;
    // Canvas maior em altura para dar espaço à antena no topo
    const w = 96, h = 104;
    const tex = scene.textures.createCanvas(key, w, h);
    const ctx = tex.getContext();
    ctx.clearRect(0, 0, w, h);

    // Toda a figura está deslocada 10px para baixo (Y_OFF=10)
    // para a antena ter espaço real no topo sem ser cortada
    const Y = 10; // offset vertical de toda a figura

    // aura suave verde Páscoa
    ctx.globalAlpha = 0.35;
    ctx.beginPath(); ctx.arc(48, 52 + Y, 40, 0, Math.PI * 2);
    ctx.fillStyle = "#86efac"; ctx.fill();
    ctx.globalAlpha = 1;

    const bodyGr = ctx.createLinearGradient(0, 38 + Y, 0, 88 + Y);
    bodyGr.addColorStop(0, "#e5f2ff"); bodyGr.addColorStop(1, "#bfdbfe");
    const headGr = ctx.createLinearGradient(0, 10 + Y, 0, 44 + Y);
    headGr.addColorStop(0, "#e5f2ff"); headGr.addColorStop(1, "#bfdbfe");

    // ── ANTENA: haste ANTES da cabeça ──
    // Haste: nasce do topo da cabeça (y=10+Y=20) e sobe até y=4
    ctx.lineWidth = 3.5; ctx.strokeStyle = "#10b981";
    ctx.beginPath(); ctx.moveTo(48, 10 + Y); ctx.lineTo(48, 4); ctx.stroke();

    // Ovinho dourado na ponta — centrado em y=10, raio vertical 6px
    // Topo = 10 - 6 = 4 ✓ (dentro do canvas)
    {
      const gr = ctx.createRadialGradient(46, 7, 1, 48, 10, 7);
      gr.addColorStop(0, "#fef9c3");
      gr.addColorStop(0.4, "#fde047");
      gr.addColorStop(1, "#d97706");
      ctx.save();
      ctx.translate(48, 10);
      ctx.scale(1, 1.35);
      ctx.beginPath(); ctx.arc(0, 0, 5, 0, Math.PI * 2);
      ctx.fillStyle = gr; ctx.fill();
      ctx.strokeStyle = "#92400e"; ctx.lineWidth = 1.5; ctx.stroke();
      ctx.restore();
      // brilho
      ctx.save();
      ctx.translate(48, 10);
      ctx.scale(1, 1.35);
      ctx.beginPath(); ctx.ellipse(-1.5, -2.5, 2.2, 1.4, -0.3, 0, Math.PI * 2);
      ctx.fillStyle = "rgba(255,255,255,0.6)"; ctx.fill();
      ctx.restore();
    }

    // ── CABEÇA (cobre a base da haste) ──
    rrFill(ctx, 26, 10 + Y, 44, 34, 18, headGr);

    // visor verde Páscoa
    const visorGr = ctx.createLinearGradient(30, 16 + Y, 66, 34 + Y);
    visorGr.addColorStop(0, "#34d399"); visorGr.addColorStop(1, "#10b981");
    rrFill(ctx, 32, 18 + Y, 32, 18, 10, visorGr);

    if (blink) {
      ctx.globalAlpha = 0.85;
      rrFill(ctx, 32, 18 + Y, 32, 18, 10, "#e5f2ff");
      ctx.globalAlpha = 1;
    }

    // olhos
    ctx.fillStyle = "#0f172a";
    if (!blink) {
      fillCircle(ctx, 41, 27 + Y, 3);
      fillCircle(ctx, 55, 27 + Y, 3);
    } else {
      ctx.lineWidth = 3; ctx.strokeStyle = "#0f172a";
      strokeLine(ctx, 38, 27 + Y, 44, 27 + Y);
      strokeLine(ctx, 52, 27 + Y, 58, 27 + Y);
    }

    // corpo
    rrFill(ctx, 22, 40 + Y, 52, 40, 20, bodyGr);
    fillCircle2(ctx, 48, 62 + Y, 8, "#86efac");

    // braços
    rrFill(ctx, 14, 48 + Y, 8, 24, 6, "#e5e7eb");
    rrFill(ctx, 74, 48 + Y, 8, 24, 6, "#e5e7eb");

    // pernas
    const baseY = 74 + Y, stepAmt = 3;
    let leftY = baseY, rightY = baseY;
    if (step === 0) { leftY = baseY - stepAmt; rightY = baseY + stepAmt; }
    else if (step === 1) { leftY = baseY + stepAmt; rightY = baseY - stepAmt; }
    rrFill(ctx, 30, leftY, 14, 10, 4, "#1f2937");
    rrFill(ctx, 52, rightY, 14, 10, 4, "#1f2937");

    // contornos cabeça e corpo
    ctx.lineWidth = 3; ctx.strokeStyle = "#0f172a";
    rrPath(ctx, 26, 10 + Y, 44, 34, 18); ctx.stroke();
    rrPath(ctx, 22, 40 + Y, 52, 40, 20); ctx.stroke();

    tex.refresh();
  }

  // ===== Fundo rico =====
  function initBackground(scene) {
    bgGraphics     = scene.add.graphics().setDepth(-60);
    hillsGraphics  = scene.add.graphics().setDepth(-50);
    groundGraphics = scene.add.graphics().setDepth(-10);
    decorGraphics  = scene.add.graphics().setDepth(-8);
    clouds = [];
    for (let i = 0; i < 20; i++) clouds.push(scene.add.graphics().setDepth(-40));
    applyBackground(scene, 0, 2600);
  }

  function applyBackground(scene, themeIdx, worldW) {
    const T = THEMES[themeIdx] || THEMES[0];

    // Céu gradiente
    bgGraphics.clear();
    bgGraphics.fillGradientStyle(T.skyTop, T.skyTop, T.skyBot, T.skyBot, 1);
    bgGraphics.fillRect(0, 0, worldW, 540);

    // Nuvens fofas
    const sp = Math.max(130, Math.floor(worldW / (clouds.length + 1)));
    clouds.forEach((g, i) => {
      g.clear();
      const x = 100 + i * sp, y = 55 + (i % 5) * 24, r = 18 + (i % 3) * 5;
      g.fillStyle(0xffffff, 0.18);
      g.fillCircle(x + 2, y + 4, r); g.fillCircle(x + 26, y + 8, r - 4); g.fillCircle(x - 20, y + 8, r - 3);
      g.fillStyle(0xffffff, 0.72);
      g.fillCircle(x, y, r); g.fillCircle(x + 24, y + 6, r - 4); g.fillCircle(x - 22, y + 7, r - 3); g.fillCircle(x + 12, y - 6, r - 7);
    });

    // Colinas (2 camadas)
    hillsGraphics.clear();
    hillsGraphics.fillStyle(T.hillColor, 0.28);
    for (let i = 0; i < Math.ceil(worldW / 320) + 1; i++) hillsGraphics.fillEllipse(i * 320 + 160, 420, 400, 200);
    hillsGraphics.fillStyle(T.grassTop, 0.22);
    for (let i = 0; i < Math.ceil(worldW / 240) + 1; i++) hillsGraphics.fillEllipse(i * 240 + 80 + (i % 2) * 60, 450, 320, 160);

    // Chão com relva
    groundGraphics.clear();
    groundGraphics.fillStyle(T.grassTop, 1);
    groundGraphics.fillRect(0, 510, worldW, 30);
    groundGraphics.fillStyle(0xbbf7d0, 0.45);
    groundGraphics.fillRect(0, 510, worldW, 8);
    groundGraphics.fillStyle(0x000000, 0.12);
    groundGraphics.fillRect(0, 534, worldW, 6);

    // Flores e tufos de relva decorativos
    decorGraphics.clear();
    const fc = [0xf9a8d4, 0xfde68a, 0xa7f3d0, 0xfda4af, 0xd8b4fe, 0xfde047];
    for (let i = 0; i < Math.floor(worldW / 55); i++) {
      const fx = 18 + i * 55 + (i % 3) * 8, fy = 514 + (i % 2) * 4, c = fc[i % fc.length];
      decorGraphics.fillStyle(c, 0.8); decorGraphics.fillCircle(fx, fy, 4);
      decorGraphics.fillStyle(0xfef9c3, 0.9); decorGraphics.fillCircle(fx, fy, 2);
    }
    decorGraphics.fillStyle(T.grassTop, 0.6);
    for (let i = 0; i < Math.floor(worldW / 80); i++) {
      const gx = 12 + i * 80 + (i % 4) * 10;
      decorGraphics.fillTriangle(gx, 511, gx + 5, 518, gx - 5, 518);
      decorGraphics.fillTriangle(gx + 10, 509, gx + 15, 516, gx + 5, 516);
    }
  }

  // ===== Canvas helpers =====
  function rrPath(ctx, x, y, w, h, r) {
    const rr = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + rr, y);
    ctx.arcTo(x + w, y, x + w, y + h, rr);
    ctx.arcTo(x + w, y + h, x, y + h, rr);
    ctx.arcTo(x, y + h, x, y, rr);
    ctx.arcTo(x, y, x + w, y, rr);
    ctx.closePath();
  }
  function rrFill(ctx, x, y, w, h, r, fill) { rrPath(ctx, x, y, w, h, r); ctx.fillStyle = fill; ctx.fill(); }
  function fillCircle(ctx, x, y, r)           { ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill(); }
  function fillCircle2(ctx, x, y, r, color)   { ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fillStyle = color; ctx.fill(); }
  function strokeLine(ctx, x1, y1, x2, y2)    { ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke(); }

  // ===== Botões UI =====
  btnMute.onclick = () => {
    muted = !muted;
    btnMute.textContent = muted ? "🔇 Som: OFF" : "🔊 Som: ON";
    if (!muted) { ensureAudio(); SFX.coin(); }
    saveGame();
  };
  btnHow.onclick      = () => howOverlay.classList.remove("hidden");
  btnCloseHow.onclick = () => howOverlay.classList.add("hidden");

  btnStart.onclick = () => {
    ensureAudio(); SFX.coin();
    playerName = (playerNameInput?.value || "").trim();
    currentLevel = 0; score = 0; lives = 3; livesLostThisLevel = 0;
    quizStats.total = 0; quizStats.correct = 0; quizStats.everWrong = false;
    try { localStorage.removeItem(SAVE_KEY); } catch {}
    startOverlay.classList.add("hidden");
    if (sceneRef) { loadLevel(sceneRef, 0); showHistory(0, () => {}); saveGame(); }
  };

  if (btnRestartGame) {
    btnRestartGame.onclick = () => {
      if (!sceneRef) return;
      pausedByTeacher = false;
      btnPause.textContent = "⏸ Pausa";
      showPauseScreen(false);
      quizOverlay.classList.add("hidden");
      btnCloseQuiz.classList.add("hidden");
      historyOverlay.classList.add("hidden");
      awaitingQuiz = false;
      touch.left = touch.right = touch.jump = false;
      score = 0; lives = 3; livesLostThisLevel = 0;
      resetQuizStats();
      Object.keys(usedQuizByLevel).forEach(k => usedQuizByLevel[k].clear());
      scoreText.setText(`⭐ Pontos: ${score}`);
      lifeText.setText(`❤️ Vidas: ${lives}`);
      sceneRef.physics.resume();
      loadLevel(sceneRef, 0);
      saveGame();
    };
  }

  if (btnPresent) {
    btnPresent.onclick = () => {
      presentationMode = !presentationMode;
      document.body.classList.toggle("presentation-mode", presentationMode);
      btnPresent.textContent = presentationMode ? "📽️ Normal" : "📽️ Apresentação";
    };
  }
});

window.addEventListener("resize", () => {
  try { if (window.__pascoa_game?.scale) window.__pascoa_game.scale.refresh(); } catch {}
});