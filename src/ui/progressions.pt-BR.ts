import type { Progression } from '../library/library';

// Only lesson text varies by language. Keep the same key-relative placeholders as the English copy.
type Copy = Pick<Progression, 'nickname' | 'summary' | 'why' | 'tips'>;

const lessons: Readonly<Record<string, Copy>> = {
  pop: {
    nickname: 'A progressão pop',
    summary:
      'Esses quatro acordes aparecem em inúmeras músicas de pop e rock. A sequência soa completa por si só e pode se repetir muitas vezes sem cansar.',
    why: {
      plain:
        'Do repouso vem a tensão, depois o par mais triste do primeiro acorde e por fim o afastamento. As notas em comum suavizam a segunda metade. {vi} e {IV} compartilham {6} e {1}, e {IV} mantém {1} na volta para {I}. Por isso o loop flui sem parecer que chegou ao fim. I, V e IV são vizinhos na fileira maior. O vi fica três colunas à direita de I na fileira menor.',
      theory:
        'I e vi têm função tônica e duas notas em comum. O IV é a subdominante. O ciclo segue as funções T-D-T-S e a volta de IV a I é um movimento plagal. Começar no I e passar pelo V dá uma sensação de firmeza. Nas colunas em quintas, as fundamentais {1}-{5}-{6}-{4} ficam no grupo de seis acordes do tom.',
    },
    tips: [
      'Comece devagar, passando uma vez pela harpa por acorde, do grave ao agudo. Depois passe duas vezes, uma em cada direção.',
      'A harpa só toca notas do acorde que você segura. Explore à vontade.',
      'Para criar uma melodia, toque zonas isoladas na parte de cima da harpa. Procure a nota que dá sensação de repouso e suba ou desça uma zona quando o acorde mudar.',
      'Para um clima mais triste, comece pelo vi. É o mesmo loop com outro ponto de partida.',
    ],
  },
  sensitive: {
    nickname: 'Pop com clima menor',
    summary:
      'A progressão pop começa pelo acorde menor. Os mesmos quatro acordes ganham um clima mais sombrio, comum nos grandes refrões de rock.',
    why: {
      plain:
        'Ao começar pelo vi, o acorde menor vira o ponto de repouso. Só essa mudança já deixa o loop inteiro mais sombrio.',
      theory:
        'É uma rotação da progressão pop. A partir do vi, ouvimos o relativo menor. Os graus ♭VI e ♭VII sobem de volta à tônica menor sem a resolução pela sensível, o que mantém a ambiguidade e o clima de hino.',
    },
    tips: [
      'Deixe o primeiro acorde soar mais tempo que os outros para destacar o clima menor.',
      'Desligue a Memória e marque a batida com acordes curtos. Ligue de novo no refrão.',
      'Deslize dois dedos para cima no acorde menor longo para adicionar vibrato e retire o efeito quando entrarem os acordes maiores.',
    ],
  },
  'doo-wop': {
    nickname: 'A progressão dos anos 50',
    summary:
      'O som das baladas de doo-wop dos anos 1950. O ritmo Rock lento dá o balanço típico das tercinas.',
    why: {
      plain:
        'Do repouso ao seu par mais triste, depois o afastamento e a tensão que pede a volta. Os três acordes maiores são vizinhos. O vi fica três colunas à direita de I na fileira menor.',
      theory:
        'O prolongamento da tônica (I-vi) prepara uma cadência completa (IV-V-I). Trocar IV por ii preserva a função e torna a linha de baixo mais suave, como no retorno ii-V.',
    },
    tips: [
      'Use Rock lento e dedilhe três notas regulares por tempo, do grave ao agudo, para acompanhar as tercinas.',
      'Troque IV por ii, menor, para chegar à versão mais jazzística da próxima lição.',
      'No último acorde, use o botão de 7ª no lugar do maior. O V7 reforça a volta a I.',
    ],
  },
  turnaround: {
    nickname: 'A volta ao início',
    summary:
      'Este loop sempre parece querer voltar ao início. Clássicos do jazz e antigos musicais usam essa passagem para retomar a música.',
    why: {
      plain:
        'Cada acorde pede o próximo. Essa atração em cadeia dá a sensação de estar sempre a caminho do repouso.',
      theory:
        'Depois do I inicial, cada fundamental desce uma quinta justa ({6}-{2}-{5}-{1}). É uma cadeia de quintas descendentes, um movimento forte na harmonia tonal. O ii prepara a dominante V7, cujo trítono ({7}-{4}) se resolve por movimento contrário em {1}-{3}. De I a vi você salta três colunas à direita e depois anda uma coluna à esquerda por vez até voltar.',
    },
    tips: [
      'Nos acordes vi e ii, segure Menor e 7ª juntos para dar a suavidade dos acordes menores com sétima.',
      'Dedilhe o V7 com leveza e rapidez. É o acorde que mais pede a volta ao repouso.',
      'Experimente Foxtrot ou Swing com o baixo automático ligado e toque notas isoladas da harpa nos contratempos.',
    ],
  },
  'three-chord': {
    nickname: 'Rock e folk com três acordes',
    summary:
      'São os três acordes principais de qualquer tom maior. Muitas músicas de folk, country, dos primórdios do rock e de rodas de violão usam só esses três.',
    why: {
      plain:
        'I é o repouso, IV é o afastamento e V é a tensão. No Omnichord, esses três acordes ficam lado a lado na fileira maior, com o repouso no meio.',
      theory:
        'Juntos, I, IV e V contêm as sete notas da escala maior e podem harmonizar quase qualquer melodia simples. IV e V ficam uma quinta justa abaixo e acima de I, nas colunas vizinhas do ciclo de quintas.',
    },
    tips: [
      'Localize I, IV e V. Em qualquer tom ficam em três colunas vizinhas, com I no meio. Por isso as colunas seguem o ciclo de quintas.',
      'Troque V por V7 na fileira de 7ª para reforçar a volta a I.',
      'Quando estiver à vontade, experimente esses três acordes em qualquer ordem.',
    ],
  },
  blues: {
    nickname: 'I7, IV7 e V7 em doze compassos',
    summary: 'O ciclo de doze compassos se repete. Os acordes de sétima dão ao blues seu som marcante.',
    why: {
      plain:
        'Os doze compassos passam pelo repouso e pelo afastamento antes de criar tensão e voltar. As sétimas dão um toque áspero aos acordes. O V cria tensão no nono compasso e passa pelo IV no décimo antes de voltar ao I no décimo primeiro. Esse desvio dá ao blues sua mistura de cansaço e satisfação.',
      theory:
        'Os três acordes têm sétima de dominante. A ♭7 é uma blue note da pentatônica menor e dá cor a I7 e IV7 sem exigir resolução. A forma tem três frases de quatro compassos, com um V7 de passagem para a repetição.',
    },
    tips: [
      'Conte os compassos em voz alta nas primeiras vezes. Quando sentir a forma, pare de contar.',
      'Os três acordes ficam na fileira de 7ª. Você pode tocar todo o blues nessa fileira.',
      'Use Swing e alterne um toque longo com um curto.',
      'Com o ritmo ligado, use Gravar para registrar uma volta e improvise na harpa sobre o loop.',
    ],
  },
  'ii-v-i': {
    nickname: 'A cadência do jazz',
    summary:
      'Uma das passagens mais comuns no jazz. Um acorde menor com sétima e uma dominante com sétima levam ao repouso em um acorde maior com sétima maior. Clássicos do jazz encadeiam essa cadência em vários tons.',
    why: {
      plain:
        'Afastamento, tensão e repouso formam o caminho completo mais curto. Cada acorde fica uma coluna à esquerda do anterior.',
      theory:
        'Preparação da dominante, dominante e tônica, com fundamentais em quintas descendentes. A sétima de cada acorde desce até a terça do próximo ({1} a {7}, {4} a {3}). Essa linha de notas guia suaviza a condução das vozes no jazz.',
    },
    tips: [
      'Para ii7, segure Menor e 7ª. Para V7, use a fileira de 7ª. Para Imaj7, segure Maior e 7ª.',
      'Os graus ii, V e I ocupam colunas vizinhas. Avance uma coluna à esquerda por vez.',
      'No acorde maior com sétima maior, aumente a Duração e deixe a harpa soar com um pouco de vibrato.',
    ],
  },
  andalusian: {
    nickname: 'A cadência andaluza',
    summary:
      'Uma descida de um acorde menor até um V maior. Aparece no flamenco, no surf rock e em músicas pop dramáticas.',
    why: {
      plain:
        'O repouso é um acorde menor. A nota mais grave desce um grau a cada troca até chegar a um acorde maior que pede com força a volta ao menor.',
      theory:
        'O baixo percorre o tetracorde frígio descendente ({1}-{b7}-{b6}-{5}). O V final é maior, emprestado da menor harmônica. A sensível {7} sobe até {1} e reinicia o loop.',
    },
    tips: [
      'Passe rapidamente do agudo ao grave em cada acorde para imitar o rasgueado do flamenco.',
      'Use o ritmo Latino e acompanhe a descida do baixo.',
      'Experimente tocar o último acorde na fileira de 7ª para reforçar a volta ao acorde menor.',
    ],
  },
  canon: {
    nickname: 'A progressão do Cânone',
    summary:
      'Os oito acordes do Cânone de Pachelbel voltam a aparecer em inúmeras músicas. O baixo repete as oito fundamentais dos acordes.',
    why: {
      plain:
        'O baixo toca a fundamental de cada acorde. Três vezes ele desce e depois sobe uma nota ({1} {5}, {6} {3}, {4} {1}). Depois sobe por {4} e {5} para recomeçar. Cada par de acordes compartilha uma nota ({I} e {V}, {vi} e {iii}, {IV} e {I}), o que ajuda a sequência a fluir.',
      theory:
        'Nos seis primeiros acordes, as fundamentais alternam uma quarta descendente e uma segunda ascendente ({1}-{5}-{6}-{3}-{4}-{1}). No Omnichord você ouve esse movimento. Com os acordes pares em primeira inversão, o baixo desceria pela escala ({1}-{7}-{6}-{5}-{4}-{3}). A sequência passa por todas as funções diatônicas e termina em uma semicadência (IV-V) que retorna ao I.',
    },
    tips: [
      'Toque devagar, sem ritmo, com uma passagem longa pela harpa por acorde. Ouça a suavidade das mudanças.',
      'Procure uma melodia em uma ou duas zonas vizinhas da harpa por acorde.',
      'Use Gravar e sobreponha camadas de notas isoladas para criar seu próprio cânone.',
    ],
  },
  mixolydian: {
    nickname: 'O sétimo grau abaixado do rock',
    summary:
      'Um acorde maior, outro maior um tom abaixo e depois IV. É uma passagem clássica do rock, com brilho e aspereza.',
    why: {
      plain:
        'O ♭VII vem de fora do tom e dá ao loop a aspereza do rock. Os três acordes ocupam colunas vizinhas da fileira maior, uma coluna à esquerda do grupo habitual de I, IV e V.',
      theory:
        'O ♭VII vem do tom menor paralelo ou da subtônica do modo mixolídio. O movimento de ♭VII a IV e a I forma uma cadeia plagal por quartas, sem sensível, com uma sonoridade modal próxima do blues.',
    },
    tips: [
      'Localize os três acordes nas colunas vizinhas da fileira maior.',
      'Desligue a Memória e experimente toques curtos e marcados.',
    ],
  },
  borrowed: {
    nickname: 'Do quarto grau maior ao menor',
    summary:
      'Dois acordes inesperados criam um clima agridoce. Primeiro aparece o III maior, depois o IV vira menor antes de o loop recomeçar.',
    why: {
      plain:
        'O III aparece maior onde se esperava um acorde menor. Depois o IV vira menor. Mudar só uma nota de cada acorde cria esse efeito agridoce.',
      theory:
        'O III maior é uma dominante secundária, V de vi, que aqui vai para IV em uma resolução de engano. O iv vem do tom menor paralelo por empréstimo modal. Seu sexto grau abaixado ({b6}) desce até a quinta de I, uma condução de vozes bem expressiva.',
    },
    tips: [
      'Para passar de IV a iv, desça uma fileira na mesma coluna. Sustente o acorde menor e ouça a mudança.',
      'Dedilhe arpejos lentos, uma nota por vez, para ouvir a mudança de cor de cada acorde.',
    ],
  },
  waltz: {
    nickname: 'Valsas e hinos',
    summary:
      'Os três acordes principais em ritmo de valsa, em 3/4. É uma forma comum em hinos, canções populares e cantigas de ninar.',
    why: {
      plain:
        'Repouso, afastamento e tensão em grupos de três tempos. Trocar o acorde no primeiro tempo de cada compasso dá o balanço da valsa.',
      theory:
        'A frase em 3/4 usa I, IV e V7 no estilo de um hino. O V7 aparece nos compassos fortes e resolve em I com cadências autênticas no fim das frases, como em muitos hinos e canções populares.',
    },
    tips: [
      'Com o ritmo Valsa, conte “um, dois, três” e troque de acorde no “um”.',
      'No “um”, toque na região grave. No “dois” e no “três”, toque de leve na região aguda.',
    ],
  },
};

export function progressionCopy(progression: Progression): Copy {
  return lessons[progression.id] ?? progression;
}
