import { getMegaData } from "./MegaData";
import PokemonData from "./PokemonData";
import samplePokemon from "./pokemonSample";
import skillList from "../Skill/skillList";
import { abilObject } from "../Ability";
import { cloneWithMethods } from "../../util/cloneWithMethods";
// 원본(PokemonData)에서 노력치, 스킬, 지닌 도구를 설정한 포켓몬 샘플
// 불변값으로 Pokemon 객체가 origin으로 지니고있는다
// tip은 내가 직접 적을테니 왠만하면 작성하지 말것

// prettier-ignore
class SamplePokemonList {
  constructor() {
    this.items = [

new samplePokemon("메가리자몽X", "0006", "AS252", "speed", "catk",
  "플레어드라이브", "드래곤클로", "지진", "용의춤", "리자몽나이트X", "선파워", "물리어태커",),

new samplePokemon("메가리자몽Y", "0006", "CS252", "speed", "atk",
  "화염방사", "에어슬래시", "솔라빔", "암석봉인", "리자몽나이트Y", "선파워", "특수어태커"),

new samplePokemon("메가라이츄Y", "0026", "CS252", "speed", "atk",
  "전자포", "기합구슬", "파도타기", "풀묶기", "라이츄나이트Y", "피뢰침", "특수어태커", 
  "메가진화 시 특성이 노가드로 바뀌어 서로의 기술이 필중합니다."),

new samplePokemon("나인테일", "0038-a", "CS252", "speed", "atk",
  "오로라베일", "프리즈드라이", "눈보라", "문포스", "빛의점토", "눈퍼뜨리기", "기점잡이",
  "오로라베일을 깔고 딜을 넣다 퇴장하는 기점잡이입니다."),

new samplePokemon("윈디", "0059", "HA252", "atk", "catk",
  "플레어드라이브", "신속", "아침햇살", "도깨비불", "울퉁불퉁멧", "위협", "물리딜탱", 
  "위협과 화상으로 적의 공격을 낮출 수 있어 물리 포켓몬 상대로 유리합니다."),

new samplePokemon("메가우츠보트", "0071", "HC252", "catk", "atk",
  "기가드레인", "오물웨이브", "기습", "힘흡수", "우츠보트나이트", "엽록소", "특수딜탱"),

new samplePokemon("파르셀", "0091", "AS252", "atk", "catk",
  "고드름침", "껍질깨기", "록블라스트", "얼음뭉치", "기합의띠", "스킬링크", "물리어태커", 
  "기합의띠로 한 턴 버티며 껍질깨기로 랭크업 후 공격합니다. 선공기엔 취약하니 주의가 필요합니다."),

new samplePokemon("팬텀", "0094", "CS252", "speed", "atk",
  "섀도볼", "오물웨이브", "길동무", "방어", "기합의띠", "저주받은바디", "특수어태커"),

new samplePokemon("메가팬텀", "0094", "CS252", "speed", "atk",
  "섀도볼", "오물웨이브", "길동무", "방어", "팬텀나이트", "저주받은바디", "특수어태커"),

new samplePokemon("럭키", "0113", "BD252", "cdef", "atk",
  "알낳기", "스텔스록", "전기자석파", "지구던지기", "진화의휘석", "자연회복", "특수막이", 
  "특수방어에 치중된 막이입니다. 지구던지기는 상대에게 고정 데미지 50을 입힙니다."),

new samplePokemon("메가아쿠스타", "0121", "AS252", "atk", "catk",
  "아쿠아브레이크", "아이스스피너", "퀵턴", "아쿠아제트", "아쿠스타나이트", "자연회복", "물리어태커"),

new samplePokemon("갸라도스", "0130", "HA252", "def", "catk",
  "폭포오르기", "지진", "도발", "전기자석파", "울퉁불퉁멧", "위협", "물리딜탱"),

new samplePokemon("썬더 (특수)", "0145", "CS252", "speed", "atk",
  "10만볼트", "열풍", "폭풍", "날개쉬기", "생명의구슬", "정전기", "특수어태커", 
  "날개쉬기로 상대방의 공격을 버티며 특성 정전기로 마비 상태이상을 유도합니다."),

new samplePokemon("썬더 (물리막이)", "0145", "HB252", "def", "atk",
  "볼트체인지", "열풍", "날개쉬기", "전기자석파", "울퉁불퉁멧", "정전기", "물리막이", 
  "날개쉬기로 상대방의 공격을 버티며 특성 정전기로 마비 상태이상을 유도합니다."),

new samplePokemon("망나뇽 (물리)", "0149", "AS252", "atk", "catk",
  "신속", "역린", "지진", "아이언헤드", "구애머리띠", "멀티스케일", "물리어태커"),

new samplePokemon("망나뇽 (특수)", "0149", "CS252", "catk", "atk",
  "폭풍", "용성군", "냉동빔", "화염방사", "구애안경", "멀티스케일", "특수어태커"),

new samplePokemon("뮤츠", "0150", "CS252", "speed", "atk",
  "사이코브레이크", "대지의힘", "냉동빔", "파동탄", "생명의구슬", "프레셔", "특수어태커"),
  
new samplePokemon("마릴리", "0184", "HA252", "atk", "catk",
  "치근거리기", "아쿠아제트", "아쿠아브레이크", "탁쳐서떨구기", "돌격조끼", "천하장사", "물리딜탱"),

new samplePokemon("블래키", "0197", "HB252", "def", "atk",
  "맹독", "희망사항", "방어", "속임수", "먹다남은음식", "정신력", "막이", 
  "속임수는 적의 공격력을 사용하여 데미지를 주기에 탱커인 블래키도 강한 데미지를 줄 수 있습니다."),

new samplePokemon("쏘콘", "0205", "HB252", "def", "speed",
  "바디프레스", "철벽", "스텔스록", "독압정", "울퉁불퉁멧", "옹골참", "물리막이", 
  "철벽으로 방어력을 올리고 바디프레스로 공격하는 물리막이 포켓몬입니다."),

new samplePokemon("핫삼", "0212", "AS252", "atk", "catk",
  "불릿펀치", "인파이트", "유턴", "칼춤", "금속코트", "테크니션", "물리어태커"),

new samplePokemon("메가핫삼", "0212", "HA252", "atk", "catk",
  "불릿펀치", "탁쳐서떨구기", "칼춤", "날개쉬기", "핫삼나이트", "테크니션", "물리딜탱"),

new samplePokemon("무장조", "0227", "HB252", "def", "catk",
  "철벽", "바디프레스", "날개쉬기", "스텔스록", "자뭉열매", "옹골참", "물리막이", 
  "철벽으로 방어력을 올리고 바디프레스로 공격하는 물리막이 포켓몬입니다."),

new samplePokemon("메가무장조", "0227", "AS252", "speed", "catk",
  "브레이브버드", "칼춤", "드릴라이너", "아이언헤드", "무장조나이트", "깨어진갑옷", "물리어태커", 
  "특성 깨어진갑옷을 발동시키고 메가진화를 하는 전략이 존재합니다."),

new samplePokemon("폴리곤2", "0233", "HB252", "def", "atk",
  "트라이어택", "냉동빔", "속임수", "HP회복", "진화의휘석", "트레이스", "특수딜탱",),

new samplePokemon("해피너스", "0242", "BD252", "cdef", "atk",
  "알낳기", "섀도볼", "명상", "지구던지기", "먹다남은음식", "자연회복", "특수막이", 
  "특수방어에 치중된 탱커입니다. 지구던지기는 상대에게 고정된 데미지를 입힙니다."),

new samplePokemon("마기라스", "0248", "HA252", "atk", "catk",
  "지진", "깨물어부수기", "스톤샤워", "탁쳐서떨구기", "돌격조끼", "모래날림", "물리딜탱", 
  "모래바람과 돌격조끼로 압도적인 특수내구를 자랑합니다."),

new samplePokemon("메가마기라스", "0248", "AS252", "speed", "catk",
  "스톤에지", "지진", "탁쳐서떨구기", "용의춤", "마기라스나이트", "모래날림", "물리어태커"),

new samplePokemon("루기아", "0249", "HC252", "catk", "atk",
  "에어로블라스트", "사이코노이즈", "HP회복", "명상", "먹다남은음식", "멀티스케일", "특수딜탱"),

new samplePokemon("칠색조", "0250", "AS252", "atk", "catk",
  "성스러운불꽃", "브레이브버드", "지진", "HP회복", "통굽부츠", "재생력", "물리어태커"),

new samplePokemon("대짱이", "0260", "HB252", "def", "speed",
  "하품", "스텔스록", "지진", "퀵턴", "자뭉열매", "급류", "기점잡이"),

new samplePokemon("메가대짱이", "0260", "AS252", "atk", "catk",
  "웨이브태클", "지진", "냉동펀치", "퀵턴", "대짱이나이트", "급류", "물리어태커", 
  "특성 쓱쓱을 활용하기 위해 잔비 특성 포켓몬과 조합하여 사용하는 것이 좋습니다"),

new samplePokemon("패리퍼", "0279", "HC252", "catk", "atk",
  "하이드로펌프", "폭풍", "유턴", "순풍", "축축한바위", "잔비", "기점잡이", 
  "특성으로 비를 내리게 한 다음 순풍을 깔고 퇴장합니다. 물타입 포켓몬들과 시너지가 좋습니다."),

new samplePokemon("가디안", "0282", "CS252", "speed", "atk",
  "문포스", "사이코키네시스", "매지컬플레임", "명상", "기합의띠", "트레이스", "특수어태커"),

new samplePokemon("메가가디안", "0282", "CS252", "speed", "atk",
  "하이퍼보이스", "사이코키네시스", "매지컬플레임", "진공파", "가디안나이트", "트레이스", "특수어태커"),

new samplePokemon("코터스", "0324", "HD252", "def", "speed",
  "화염방사", "스텔스록", "클리어스모그", "하품", "뜨거운바위", "가뭄", "기점잡이", 
  "특성으로 쾌청을 깐 다음 스텔스록을 깔고 퇴장합니다. 불꽃타입 포켓몬들과 시너지가 좋습니다."),

new samplePokemon("메가입치트", "0303", "AS252", "atk", "catk",
  "치근거리기", "칼춤", "기습", "냉동펀치", "입치트나이트", "위협", "물리어태커"),
  
new samplePokemon("메가보만다", "0373", "AS252", "speed", "catk",
  "이판사판태클", "용의춤", "역린", "날개쉬기", "보만다나이트", "위협", "물리어태커"),

new samplePokemon("메가메타그로스", "0376", "AS252", "speed", "catk",
  "코멧펀치", "사념의박치기", "지진", "불릿펀치", "메타그로스나이트", "클리어바디", "물리어태커"),

new samplePokemon("가이오가", "0382", "CS252", "catk", "atk",
  "해수스파우팅", "근원의파동", "번개", "냉동빔", "구애스카프", "잔비", "특수어태커"),

new samplePokemon("원시가이오가", "0382", "CS252", "catk", "atk",
  "해수스파우팅", "근원의파동", "번개", "냉동빔", "쪽빛구슬", "잔비", "특수어태커"),

new samplePokemon("그란돈", "0383", "HA252", "atk", "catk",
  "단애의칼", "히트스탬프", "암석봉인", "스텔스록", "자뭉열매", "가뭄", "물리딜탱"),

new samplePokemon("원시그란돈", "0383", "HA252", "atk", "catk",
  "단애의칼", "히트스탬프", "암석봉인", "스텔스록", "주홍구슬", "가뭄", "물리딜탱"),

new samplePokemon("메가레쿠쟈", "0384", "AS252", "atk", "catk",
  "화룡점정", "지진", "신속", "칼춤", "생명의구슬", "에어록", "물리어태커"),

new samplePokemon("엠페르트 (특수)", "0395", "HC252", "catk", "atk",
  "파도타기", "냉동빔", "진공파", "러스터캐논", "슈케열매", "승기", "특수딜탱"),

new samplePokemon("엠페르트 (기점잡이)", "0395", "HD252", "cdef", "atk",
  "퀵턴", "스텔스록", "하품", "냉동빔", "슈케열매", "승기", "기점잡이"),
  
new samplePokemon("찌르호크", "0398", "AS252", "speed", "catk",
  "브레이브버드", "이판사판태클", "유턴", "전광석화", "구애머리띠", "이판사판", "물리어태커"),

new samplePokemon("메가이어롭", "0428", "AS252", "speed", "catk",
  "인파이트", "트리플악셀", "속이기", "메가톤킥", "이어롭나이트", "유연", "물리어태커"),

new samplePokemon("한카리아스", "0445", "AS252", "speed", "catk",
  "지진", "스케일샷", "아이언헤드", "스텔스록", "속임수주사위", "까칠한피부", "물리어태커"),

new samplePokemon("메가한카리아스", "0445", "AS252", "speed", "catk",
  "지진", "스케일샷", "칼춤", "암석봉인", "한카리아스나이트", "까칠한피부", "물리어태커"),

new samplePokemon("메가한카리아스Z", "0445", "CS252", "speed", "atk",
  "용성군", "파워젬", "화염방사", "파도타기", "한카리아스나이트Z", "까칠한피부", "특수어태커"),

new samplePokemon("하마돈", "0450", "HD252", "cdef", "catk",
  "지진", "하품", "스텔스록", "게으름피우기", "자뭉열매", "모래날림", "막이"),

new samplePokemon("맘모꾸리", "0473", "AS252", "speed", "catk",
  "지진", "얼음뭉치", "고드름떨구기", "죽기살기", "기합의띠", "둔감", "물리어태커", 
  "기합의 띠로 피 1로 버틴 다음 죽기살기로 상대 피를 똑같이 1로 만들고 선공기 얼음뭉치로 적을 잡는 콤보가 존재합니다"),

new samplePokemon("엘레이드", "0475", "AS252", "speed", "catk",
  "성스러운칼", "사이코커터", "리프블레이드", "야습", "생명의구슬", "예리함", "물리어태커"),

new samplePokemon("메가엘레이드", "0475", "AS252", "speed", "catk",
  "성스러운칼", "사이코커터", "리프블레이드", "야습", "엘레이드나이트", "예리함", "물리어태커"),

new samplePokemon("워시로토무", "0479-w", "CS252", "speed", "atk",
  "하이드로펌프", "볼트체인지", "10만볼트", "도깨비불", "자뭉열매", "부유", "특수어태커"),

new samplePokemon("히트로토무", "0479-h", "CS252", "speed", "atk",
  "오버히트", "볼트체인지", "섀도볼", "트릭", "구애스카프", "부유", "특수어태커"),

new samplePokemon("커트로토무", "0479-c", "CS252", "speed", "atk",
  "리프스톰", "볼트체인지", "10만볼트", "섀도볼", "구애안경", "부유", "특수어태커"),

new samplePokemon("디아루가", "0483", "HC252", "catk", "atk",
  "용성군", "러스터캐논", "대지의힘", "메탈버스트", "돌격조끼", "프레셔", "특수딜탱",
  "프레셔로 상대의 PP 소모를 압박하고 돌격조끼로 특수내구를 높인 특수딜탱입니다."),

new samplePokemon("히드런", "0485", "HC252", "def", "atk",
  "마그마스톰", "대지의힘", "도발", "대타출동", "풍선", "타오르는불꽃", "특수딜탱"),

new samplePokemon("크레세리아", "0488", "HB252", "def", "atk",
  "달빛", "명상", "어시스트파워", "초승달춤", "울퉁불퉁멧", "부유", "막이", 
  "명상을 통해 특수 포켓몬 상대로 랭크업을 쌓고 어시스트파워로 공격합니다."),

new samplePokemon("샤로다", "0497", "CS252", "speed", "atk",
  "리프스톰", "뱀눈초리", "씨뿌리기", "대타출동", "먹다남은음식", "심술꾸러기", "특수어태커", 
  "특성 심술꾸러기를 사용시 리프스톰을 사용할 때 마다 특수공격이 2랭크 상승합니다."),

new samplePokemon("히검귀", "0503-h", "AS252", "speed", "catk",
 "비검천중파", "성스러운칼", "퀵턴", "기습", "구애스카프", "예리함", "물리어태커"),

new samplePokemon("몰드류", "0530", "AS252", "speed", "catk",
  "지진", "아이언헤드", "칼춤", "암석봉인", "기합의띠", "틀깨기", "물리어태커"),

new samplePokemon("불비달마", "0555-g", "AS252", "speed", "catk",
  "고드름떨구기", "플레어드라이브", "유턴", "지진", "구애스카프", "무아지경", "물리어태커", ),

new samplePokemon("배바닐라", "0584", "HC252", "catk", "atk",
  "프리즈드라이", "눈보라", "얼음뭉치", "오로라베일", "녹지않는얼음", "눈퍼뜨리기", "기점잡이",
  "오로라베일을 깔고 딜을 넣다 퇴장합니다."),

new samplePokemon("뽀록나", "0591", "HB252", "def", "atk",
  "버섯포자", "기가드레인", "클리어스모그", "속임수", "검은진흙", "재생력", "막이", 
  "명중률 100%의 수면기 버섯포자가 아이덴티티인 포켓몬입니다."),

new samplePokemon("맘복치", "0594", "BD252", "def", "speed",
  "퀵턴", "방어", "치유소원", "희망사항", "울퉁불퉁멧", "재생력", "막이", 
  "특성 재생력과 퀵턴으로 잦은 교체를 수행하는 쿠션형 막이 포켓몬입니다."),

new samplePokemon("전툴라", "0596", "CS252", "speed", "atk",
  "끈적끈적네트", "번개", "벌레의야단법석", "전기자석파", "기합의띠", "복안", "기점잡이", 
  "끈끈넷을 깔고 전기자석파로 마비를 건 뒤 딜을 넣다 퇴장합니다."),

new samplePokemon("너트령", "0598", "HB252", "def", "catk",
  "아이언헤드", "방어", "씨뿌리기", "대타출동", "먹다남은음식", "철가시", "막이"),

new samplePokemon("샹델라", "0609", "CS252", "speed", "atk",
  "화염방사", "섀도볼", "에너지볼", "트릭", "구애스카프", "타오르는불꽃", "특수어태커"),

new samplePokemon("툰베어", "0614", "AS252", "atk", "catk",
  "고드름떨구기", "인파이트", "아쿠아브레이크", "지진", "생명의구슬", "눈치우기", "물리어태커"),

new samplePokemon("삼삼드래", "0635", "CS252", "speed", "atk",
  "용성군", "악의파동", "화염방사", "유턴", "구애스카프", "부유", "특수어태커"),

new samplePokemon("불카모스", "0637", "HB252", "def", "atk",
  "불꽃춤", "도깨비불", "아침햇살", "나비춤", "자뭉열매", "불꽃몸", "특수딜탱"),

new samplePokemon("블랙큐레무", "0646-a", "AS252", "speed", "catk",
  "고드름침", "크로스썬더", "용의춤", "스케일샷", "속임수주사위", "테라볼티지", "물리어태커"),

new samplePokemon("랜드로스", "0645-a", "HA252", "def", "catk",
  "지진", "유턴", "스텔스록", "암석봉인", "울퉁불퉁멧", "위협", "물리딜탱"),

new samplePokemon("게노세크트", "0649", "CS252", "speed", "atk",
  "철제광선", "화염방사", "10만볼트", "냉동빔", "구애안경", "다운로드", "특수어태커"),

new samplePokemon("파이어로", "0663", "AS252", "atk", "catk",
  "브레이브버드", "플레어드라이브", "유턴", "더블윙", "구애머리띠", "질풍날개", "물리어태커"),

new samplePokemon("개굴닌자", "0658", "CS252", "speed", "atk",
  "물수리검", "악의파동", "냉동빔", "오물웨이브", "기합의띠", "변환자재", "특수어태커"),

new samplePokemon("메가개굴닌자", "0658", "CS252", "speed", "atk",
  "물수리검", "악의파동", "냉동빔", "오물웨이브", "개굴닌자나이트", "변환자재", "특수어태커"),

new samplePokemon("플라엣테", "0670", "CS252", "speed", "atk",
  "문포스", "명상", "드레인키스", "파멸의빛", "구애스카프", "공생", "특수어태커"),

new samplePokemon("메가플라엣테", "0670", "CS252", "speed", "atk",
  "문포스", "명상", "드레인키스", "파멸의빛", "플라엣테나이트", "공생", "특수어태커"),

new samplePokemon("견고라스", "0697", "AS252", "speed", "catk",
  "양날박치기", "스케일샷", "용의춤", "불꽃엄니", "기합의띠", "돌머리", "물리어태커"),

new samplePokemon("님피아 (막이)", "0700", "HB252", "def", "atk",
  "하이퍼보이스", "하품", "희망사항", "방어", "먹다남은음식", "페어리스킨", "막이"),

new samplePokemon("님피아 (특수딜탱)", "0700", "HC252", "catk", "atk",
  "하이퍼보이스", "전광석화", "매지컬플레임", "명상", "요정의깃털", "페어리스킨", "특수딜탱"),

 new samplePokemon("크레베이스", "0713", "HB252", "def", "cdef",
  "바디프레스", "철벽", "HP회복", "미러코트", "울퉁불퉁멧", "옹골참", "물리막이", 
  "물리 내구에 치중된 막이 포켓몬입니다. 특수 공격은 옹골참으로 버티고 미러코트로 반사 합니다."),

new samplePokemon("제르네아스", "0716", "CS252", "speed", "atk",
  "문포스", "지오컨트롤", "기합구슬", "대타출동", "파워풀허브", "페어리오라", "특수어태커", ),

new samplePokemon("이벨타르", "0717", "CS252", "speed", "atk",
  "데스윙", "기습", "속임수", "탁쳐서떨구기", "생명의구슬", "다크오라", "특수어태커"),

new samplePokemon("누리레느", "0730", "CS252", "catk", "speed",
  "물거품아리아", "문포스", "아쿠아제트", "퀵턴", "돌격조끼", "급류", "특수딜탱"),

new samplePokemon("깨비물거미", "0752", "HA252", "atk", "catk", 
  "끈적끈적네트", "아쿠아브레이크", "흡혈", "덤벼들기", "신비의물방울", "수포", "물리딜탱"), 


new samplePokemon("메가갑주무사", "0768", "HA252", "atk", "catk",
  "만나자마자", "아쿠아제트", "아이언헤드", "기습", "갑주무사나이트", "단단한발톱", "물리딜탱"),

new samplePokemon("따라큐", "0778", "AS252", "speed", "catk",
  "야습", "칼춤", "섀도클로", "치근거리기", "생명의구슬", "탈", "물리어태커", 
  "특성 탈로 한 턴 버티고 칼춤으로 랭크업 후 공격합니다."),

new samplePokemon("카푸꼬꼬꼭 (벽깔이)", "0785", "HS252", "speed", "atk",
  "리플렉터", "빛의장막", "볼트체인지", "도발", "빛의점토", "일렉트릭메이커", "기점잡이", 
  "쌍벽을 깔고 볼트체인지로 퇴장합니다. 랭크업이 있는 어태커와 시너지가 좋습니다."),

new samplePokemon("카푸꼬꼬꼭 (특수)", "0785", "CS252", "speed", "atk",
  "10만볼트", "볼트체인지", "매지컬샤인", "풀묶기", "생명의구슬", "일렉트릭메이커", "특수어태커",),

new samplePokemon("카푸느지느", "0788", "HC252", "catk", "atk",
  "파도타기", "문포스", "명상", "냉동빔", "먹다남은음식", "미스트메이커", "특수딜탱"),

new samplePokemon("텅비드", "0793", "CS252", "speed", "atk",
  "메테오빔", "오물웨이브", "풀묶기", "10만볼트", "파워풀허브", "비스트부스트", "특수어태커"),

new samplePokemon("페로코체", "0795", "AS252", "atk", "catk",
  "인파이트", "유턴", "트리플악셀", "독찌르기", "기합의띠", "비스트부스트", "물리어태커"),

new samplePokemon("철화구야", "0797", "HB252", "def", "speed",
  "헤비봄버", "에어슬래시", "씨뿌리기", "대타출동", "먹다남은음식", "비스트부스트", "막이", 
  "대타출동과 씨뿌리기로 상대를 갉아먹는 깔짝형 막이 포켓몬입니다."),

new samplePokemon("종이신도", "0798", "AS252", "speed", "catk",
  "리프블레이드", "성스러운칼", "스마트호른", "칼춤", "기합의띠", "비스트부스트", "물리어태커",),

new samplePokemon("아고용", "0804", "CS252", "speed", "atk",
  "용성군", "오물웨이브", "불대문자", "유턴", "구애스카프", "비스트부스트", "특수어태커"),

new samplePokemon("멜메탈", "0809", "HA252", "atk", "catk",
  "더블펀처", "번개펀치", "지진", "DD래리어트", "생명의구슬", "철주먹", "물리딜탱"),

new samplePokemon("고릴타", "0812", "HA252", "cdef", "catk",
  "드럼어택", "그래스슬라이더", "탁쳐서떨구기", "유턴", "돌격조끼", "그래스메이커", "물리딜탱"),

new samplePokemon("에이스번", "0815", "AS252", "speed", "catk",
  "화염볼", "무릎차기", "기습", "칼춤", "생명의구슬", "리베로", "물리어태커"),

new samplePokemon("아머까오", "0823", "HB252", "def", "catk",
  "철벽", "바디프레스", "날개쉬기", "아이언헤드", "먹다남은음식", "미러아머", "물리막이", 
  "철벽으로 방어력을 올리고 바디프레스로 공격하는 물리막이 포켓몬입니다."),

new samplePokemon("오롱털", "0861", "HB252", "def", "catk",
  "리플렉터", "빛의장막", "소울크래시", "막말내뱉기", "빛의점토", "짓궂은마음", "기점잡이", 
  "쌍벽을 깔고 막말내뱉기로 퇴장합니다. 랭크업 어태커와 시너지가 좋습니다."),

new samplePokemon("어래곤", "0882", "AS252", "speed", "catk",
  "아가미물기", "역린", "사이코팽", "깨물어부수기", "구애스카프", "옹골찬턱", "물리어태커", 
  "아가미물기는 선공을 할 시 매우 강력합니다. 사이코팽으로 적의 쌍벽을 부술 수 있습니다."),

new samplePokemon("드래펄트", "0887", "CS252", "speed", "cdef",
  "드래곤애로", "섀도볼", "용성군", "기습", "생명의구슬", "틈새포착", "특수어태커", 
  "공격과 특공이 둘다 높은 쌍두형 어태커입니다. 용성군으로 특공이 떨어져도 물리기로 계속 싸울 수 있습니다."),

new samplePokemon("자시안", "0888", "AS252", "speed", "catk",
  "거수참", "치근거리기", "칼춤", "인파이트", "녹슨검", "불요의검", "물리어태커"),

new samplePokemon("자마젠타", "0889", "HB252", "def", "catk",
  "거수탄", "바디프레스", "철벽", "깨물어부수기", "녹슨방패", "불굴의방패", "물리딜탱", 
  "철벽으로 방어력을 올리고 바디프레스로 공격합니다."),

new samplePokemon("무한다이노", "0890", "CS252", "speed", "atk",
  "다이맥스포", "오물웨이브", "화염방사", "섀도볼", "생명의구슬", "프레셔", "특수어태커"),

new samplePokemon("악라오스", "0892-a", "AS252", "atk", "catk",
  "암흑강타", "기습", "인파이트", "아이언헤드", "구애머리띠", "보이지않는주먹", "물리어태커"),

new samplePokemon("물라오스", "0892-b", "AS252", "atk", "catk",
  "수류연타", "아쿠아제트", "인파이트", "칼춤", "펀치글러브", "보이지않는주먹", "물리어태커", 
  "펀치글러브를 채용하여 울퉁불퉁멧에 강합니다."),
                                              // 내구 최적화 조정
new samplePokemon("레지에레키 (벽깔이)", "0894", "H92A4B92D108S212", "speed", "catk",
  "리플렉터", "빛의장막", "와일드볼트", "대폭발", "빛의점토", "트랜지스터", "기점잡이", 
  "쌍벽을 깔고 대폭발로 퇴장하여 후속 포켓몬의 기점을 잡습니다."),

new samplePokemon("레지에레키 (특수)", "0894", "CS252", "catk", "atk",
  "10만볼트", "볼트체인지", "일렉트릭볼", "파괴광선", "구애안경", "트랜지스터", "특수어태커", 
  "현존하는 포켓몬중 가장 빠른 포켓몬입니다."),

new samplePokemon("레지드래고", "0895", "CS252", "speed", "atk",
  "드래곤에너지", "용성군", "파괴광선", "원시의힘", "구애스카프", "용의턱", "특수어태커"),

new samplePokemon("백마렉스", "0898-a", "HA252", "atk", "speed",
  "블리자드랜스", "10만마력", "트릭룸", "칼춤", "먹다남은음식", "혼연일체(백)", "물리딜탱", 
  "스피드가 낮기에 트릭룸을 사용합니다. 트릭룸이 있는 기점잡이와 시너지가 좋습니다."),

new samplePokemon("흑마렉스", "0898-b", "CS252", "catk", "atk",
  "아스트랄비트", "사이코쇼크", "트릭", "나쁜음모", "구애스카프", "혼연일체(흑)", "특수어태커"),

new samplePokemon("사마자르", "0900", "AS252", "speed", "catk",
  "시저크로스", "암석액스", "깜짝베기", "페인트", "기합의띠", "예리함", "물리어태커"),

new samplePokemon("다투곰", "0901-a", "HA252", "atk", "catk",
  "지진", "객기", "개척하기", "칼춤", "화염구슬", "근성", "물리딜탱", 
  "화염구슬로 화상을 입고 근성+객기로 적을 공격합니다."),

new samplePokemon("달투곰", "0901-b", "HC252", "catk", "atk",
  "블러드문", "하이퍼보이스", "대지의힘", "진공파", "돌격조끼", "심안", "특수딜탱"),

new samplePokemon("대쓰여너", "0902", "AS252", "atk", "catk",
  "웨이브태클", "아쿠아제트", "성묘", "퀵턴", "생명의구슬", "적응력", "물리어태커"),

new samplePokemon("포푸니크", "0903", "AS252", "speed", "catk",
  "페이탈클로", "인파이트", "유턴", "지옥찌르기", "하양허브", "곡예", "물리어태커", 
  "인파이트 사용시 하양허브, 특성 곡예가 발동하여 스피드가 2배가 됩니다."),

new samplePokemon("마스카나", "0908", "AS252", "speed", "catk",
  "트릭플라워", "트리플악셀", "탁쳐서떨구기", "유턴", "구애스카프", "변환자재", "물리어태커", 
  "트릭플라워는 급소 확정 필중기입니다."),

new samplePokemon("라우드본", "0911", "HB252", "def", "atk",
  "플레어송", "게으름피우기", "도깨비불", "섀도볼", "먹다남은음식", "천진", "막이"),

new samplePokemon("파라블레이즈", "0937", "AS252", "atk", "catk",
  "원념의칼", "야습", "칼춤", "폴터가이스트", "기합의띠", "깨어진갑옷", "물리어태커"),

new samplePokemon("찌리배리", "0939", "HD252", "cdef", "atk",
  "파라볼라차지", "볼트체인지", "물붓기", "게으름피우기", "먹다남은음식", "전기로바꾸기", "막이"),

new samplePokemon("클레스퍼트라", "0956", "CS252", "catk", "atk",
  "방어", "명상", "루미나콜리전", "배턴터치", "기합의띠", "가속", "기점잡이", 
  "특성 가속과 명상으로 랭크업을 쌓은 뒤 배턴터치로 후속 에이스에게 랭크업을 넘겨줍니다."),

new samplePokemon("킬라플로르", "0970", "HS252", "speed", "atk",
  "킬러스핀", "파워젬", "스텔스록", "독압정", "울퉁불퉁멧", "독치장", "기점잡이", 
  "독압정과 스록을 깔고 퇴장합니다. 독압정은 2번 깔면 맹독압정이 됩니다."),

new samplePokemon("메가킬라플로르", "0970", "CS252", "speed", "atk",
  "파워젬", "오물웨이브", "대지의힘", "니들가드", "킬라플로르나이트", "독치장", "특수어태커"),

new samplePokemon("어써러셔", "0977", "HB252", "def", "catk",
  "땅가르기", "방어", "하품", "웨이브태클", "먹다남은음식", "천진", "물리막이", 
  "특성 천진은 상대방의 랭크업을 무시하기에 랭크업 어태커를 상대하기 좋습니다."),

new samplePokemon("저승갓숭", "0979", "HA252", "atk", "catk",
  "분노의주먹", "드레인펀치", "벌크업", "도발", "먹다남은음식", "오기", "물리딜탱", 
  "분노의 주먹은 적의 공격을 맞을수록 위력이 올라갑니다. 벌크업과 드레인펀치로 버티다 반격합니다."),

new samplePokemon("대도각참", "0983", "HA252", "atk", "catk",
  "도각참", "기습", "아이언헤드", "칼춤", "검은안경", "총대장", "물리딜탱", 
  "특성 총대장 효과를 위해 마지막에 출전하는 것이 좋습니다."),

new samplePokemon("사나운버섯", "0986", "HA252", "atk", "catk",
  "버섯포자", "기습", "깨물어부수기", "개척하기", "부스트에너지", "고대활성", "물리딜탱"),

new samplePokemon("날개치는머리", "0987", "CS252", "speed", "atk",
  "문포스", "병상첨병", "전기자석파", "도발", "부스트에너지", "고대활성", "특수어태커", 
  "전기자석파로 상대에게 마비를 걸면 병상첨병의 위력이 2배가 됩니다."),

new samplePokemon("무쇠바퀴", "0990", "AS252", "speed", "catk",
  "지진", "탁쳐서떨구기", "아이스스피너", "고속스핀", "부스트에너지", "쿼크차지", "물리어태커"),

new samplePokemon("무쇠보따리", "0991", "CS252", "speed", "atk",
  "하이드로펌프", "프리즈드라이", "퀵턴", "냉동빔", "생명의구슬", "쿼크차지", "특수어태커"),

new samplePokemon("무쇠손", "0992", "HA252", "atk", "catk",
  "아이언헤드", "와일드볼트", "드레인펀치", "냉동펀치", "돌격조끼", "쿼크차지", "물리딜탱"),

new samplePokemon("무쇠독나방", "0994", "CS252", "speed", "atk",
  "불꽃춤", "오물웨이브", "에너지볼", "매지컬샤인", "부스트에너지", "쿼크차지", "특수어태커"),

new samplePokemon("드닐레이브", "0998", "AS252", "atk", "catk",
  "대검돌격", "지진", "얼음뭉치", "고드름떨구기", "생명의구슬", "열교환", "물리딜탱", 
  "후공 대검돌격 후 다음턴에 선공기 얼음뭉치를 쓴다면 대검돌격 디메리트를 받지 않을 수 있습니다."),

new samplePokemon("메가드닐레이브", "0998", "HA252", "atk", "catk",
  "대검돌격", "지진", "얼음뭉치", "고드름떨구기", "드닐레이브나이트", "열교환", "물리딜탱", 
  "후공 대검돌격 후 다음턴에 선공기 얼음뭉치를 쓴다면 대검돌격 디메리트를 받지 않을 수 있습니다."),

new samplePokemon("파오젠", "1002", "AS252", "speed", "catk",
  "고드름떨구기", "기습", "성스러운칼", "얼음뭉치", "기합의띠", "재앙의검", "물리어태커"),

new samplePokemon("딩루", "1003", "HB252", "def", "catk",
  "지진", "카타스트로피", "스텔스록", "날려버리기", "자뭉열매", "재앙의그릇", "막이", 
  "스텔스록을 깔고 날려버리기로 적을 교체시켜 데미지를 입힙니다. 카타스트로피는 적의 현재 체력을 절반으로 깎습니다."),

new samplePokemon("위유이", "1004", "CS252", "catk", "atk",
  "불대문자", "화염방사", "오버히트", "악의파동", "구애스카프", "재앙의구슬", "특수어태커"),

new samplePokemon("고동치는달", "1005", "AS252", "speed", "catk",
  "지진", "스케일샷", "탁쳐서떨구기", "용의춤", "부스트에너지", "고대활성", "물리어태커"),

new samplePokemon("무쇠무인", "1006", "AS252", "speed", "catk",
  "인파이트", "길동무", "야습", "소울크래시", "부스트에너지", "쿼크차지", "물리어태커"),

new samplePokemon("코라이돈", "1007", "AS252", "speed", "catk",
  "플레어드라이브", "인파이트", "유턴", "역린", "구애스카프", "진홍빛고동", "물리어태커"),

new samplePokemon("미라이돈", "1008", "CS252", "catk", "atk",
  "라이트닝드라이브", "볼트체인지", "용성군", "매지컬샤인", "구애안경", "하드론엔진", "특수어태커"),

new samplePokemon("굽이치는물결", "1009", "CS252", "speed", "atk",
  "하이드로스팀", "용성군", "화염방사", "퀵턴", "부스트에너지", "고대활성", "특수어태커"),

new samplePokemon("브리두라스", "1018", "HC252", "catk", "atk",
  "용성군", "러스터캐논", "울부짖기", "스텔스록", "자뭉열매", "지구력", "특수딜탱"),

new samplePokemon("라티오스", "0381", "CS252", "speed", "atk",
  "용성군", "러스터퍼지", "파동탄", "10만볼트", "구애스카프", "부유", "특수어태커"),

  // 체력 공격력 방어력 특공 특방 스피드
    ];

    // 증강(아수라장)에서만 등장하는 전용 샘플 포켓몬 목록
    this.augmentItems = [
      new samplePokemon("레지기가스", "0486", "HA252", "atk", "catk", "묵사발", "화풀이", "드레인펀치", "냉동펀치", "돌격조끼", "슬로스타트", "물리딜탱", "선택 시 특성과 관련된 증강을 추가로 획득합니다.", null, ["fastStarter"]),
      new samplePokemon("이븐곰", "0760", "HA252", "atk", "catk", "이판사판태클", "드레인펀치", "냉동펀치", "지진", "돌격조끼", "복슬복슬", "물리딜탱"),
      new samplePokemon("메가 플라이곤", "0330", "AS252", "speed", "catk", "지진", "스케일샷", "용의춤", "유턴", "플라이곤나이트", "부유", "물리어태커", "메가진화 시 벌레/드래곤 타입으로 변하며, 특성 색안경은 반감되는 기술의 위력을 2배로 만듭니다."),
      new samplePokemon("최강의 잉어킹", "0129-g", "H28 C252 S228", "speed", "atk", "튀어오르기", "튀어오르기", "튀어오르기", "튀어오르기", "잉어킹나이트", "최강의잉어킹", "특수어태커", `모든 능력치가 999로 고정됩니다.\n기술만 어떻게든 바꾼다면...?`),
      new samplePokemon("기기기어르", "0601", "HA252", "atk", "catk", "기어소서", "기어체인지", "와일드볼트", "방어", "먹다남은음식", "기어메이킹", "물리딜탱", "매 턴마다 기어를 추가하여 능력치가 조금씩 오릅니다.", "0601-7"),
      new samplePokemon("켄타로스 (1세대)", "0128", "AS252", "speed", "catk", "파괴광선", "눈보라", "지진", "10만볼트", "생명의구슬", "전관예우", "물리어태커", "선택 시 전용 증강 3개와 시너지 버프를 획득합니다.", "0128-a", ["specialSwordAndShield", "lostTechnologyBlizzard", "lostTechnologyHyperBeam"]),
      new samplePokemon("뮤츠 (1세대)", "0150", "CS252", "catk", "atk", "사이코키네시스", "눈보라", "나쁜음모", "HP회복", "생명의구슬", "프레셔", "특수어태커", "선택 시 전용 증강 3개와 시너지 버프를 획득합니다.", "0150-a", ["specialSwordAndShield", "lostTechnologyBlizzard", "lostTechnologyPsychic"]),
      new samplePokemon("휘석 플라엣테", "0670", "HC252", "catk", "atk", "문포스", "명상", "드레인키스", "파멸의빛", "진화의휘석", "공생", "특수딜탱", "진화의 휘석 효과를 받아 방어와 특수방어가 1.5배 상승합니다.", null, ["eviolite"]),
      new samplePokemon("휘석 단단지", "0213", "HA252", "atk", "catk", "스텔스록", "끈적끈적네트", "탁쳐서떨구기", "암석봉인", "진화의휘석", "옹골참", "막이", "진화의 휘석 효과를 받아 방어와 특수방어가 1.5배 상승합니다.", null, ["eviolite"]),
      new samplePokemon("절각참", "0625", "HA252", "atk", "catk", "기습", "칼춤", "아이언헤드", "가위자르기", "진화의휘석", "오기", "물리딜탱", "진화의 휘석 효과를 받아 방어와 특수방어가 1.5배 상승합니다.", null, ["giveMeKnockOff"]),
      new samplePokemon("지우개굴닌자", "0658-a", "CS252", "speed", "atk", "물수리검+", "악의파동", "냉동빔", "오물웨이브", "생명의구슬", "유대진화", "특수어태커", "특성 유대진화로 물수리검의 위력이 20이 되며 3회 공격으로 고정됩니다."),
    ];
  }
  // sampleName으로 객체 찾기
  getDataBySampleName(sampleName) {
    if (!sampleName) return null;
    if (typeof sampleName === "object") {
      sampleName = sampleName.sampleName || sampleName.id || sampleName.name;
      if (!sampleName) return null;
    }
    if (typeof sampleName !== "string") return null;
    const augmentAliasMap = {
      플라이곤: "메가 플라이곤",
      메가플라이곤: "메가 플라이곤",
      잉어킹: "최강의 잉어킹",
      "켄타로스 (증강)": "켄타로스 (1세대)",
      "뮤츠 (증강)": "뮤츠 (1세대)",
      "지우 개굴닌자": "지우개굴닌자",
      단단지: "휘석 단단지",
      "휘석 절각참": "절각참",
      "휘석절각참": "절각참",
    };
    const normalizedAugName = augmentAliasMap[sampleName] || sampleName;
    const augExact = this.augmentItems.find((item) => item.sampleName === normalizedAugName);
    if (augExact) return augExact;
    const exact = this.items.find((item) => item.sampleName === sampleName);
    if (exact) return exact;
    return (
      this.items.find((item) => item.sampleName.startsWith("메가") && item.sampleName.replace(/^메가/, "") === sampleName) ||
      this.items.find((item) => item.sampleName.replace(/\s*\(.*?\)/, "") === sampleName.replace(/\s*\(.*?\)/, "")) ||
      null
    );
  }
  // 슬롯 엔트리(sampleName 문자열 또는 커스텀 diff 객체)로 완성된 샘플 객체 생성
  // 커스텀이 없으면 원본 샘플을 그대로 반환하고, 있으면 원본을 복제한 뒤 커스텀 값을 덮어쓴다
  buildSample(entry) {
    const raw = this.getDataBySampleName(entry);
    if (!raw) return null;
    if (typeof entry !== "object" || !entry) return raw;

    const sample = cloneWithMethods(raw);
    const { item, abil, skills, stat, hp, evs, nature, megaData } = entry;
    if (item !== undefined && item !== null) sample.item = item === "없음" ? "" : item;
    if (abil) sample.abil = buildAbil(typeof abil === "object" ? abil.name : abil);
    if (skills) {
      [1, 2, 3, 4].forEach((n) => {
        const skillName = typeof skills[n] === "object" ? skills[n]?.name : skills[n];
        if (skillName) sample.skill[n] = { ...skillList.search(skillName), skillNumber: n };
      });
    }
    if (hp !== undefined && hp !== null) sample.hp = hp;
    if (stat) sample.stat = { ...sample.stat, ...stat };
    if (evs) sample.evs = evs;
    if (nature) sample.nature = nature;
    if (megaData && sample.megaData) sample.megaData = { ...sample.megaData, ...megaData };
    const targetMega = getMegaData(sample);
    if (targetMega) {
      const megaPokemon = PokemonData.getPokemonDataByUniqueKey(targetMega.megaFormId);
      if (megaPokemon) {
        const evObj = sample.evs || { hp: 0, atk: 0, def: 0, catk: 0, cdef: 0, speed: 0 };
        const nat = sample.nature || { up: null, down: null };
        let mAtk = Math.floor((megaPokemon.atk * 2 + Math.floor((evObj.atk || 0) / 4) + 31) / 2) + 5;
        let mDef = Math.floor((megaPokemon.def * 2 + Math.floor((evObj.def || 0) / 4) + 31) / 2) + 5;
        let mCatk = Math.floor((megaPokemon.catk * 2 + Math.floor((evObj.catk || 0) / 4) + 31) / 2) + 5;
        let mCdef = Math.floor((megaPokemon.cdef * 2 + Math.floor((evObj.cdef || 0) / 4) + 31) / 2) + 5;
        let mSpeed = Math.floor((megaPokemon.speed * 2 + Math.floor((evObj.speed || 0) / 4) + 31) / 2) + 5;
        const mStat = { atk: mAtk, def: mDef, catk: mCatk, cdef: mCdef, speed: mSpeed };
        if (nat.up && nat.up !== nat.down && mStat[nat.up]) mStat[nat.up] = Math.floor(mStat[nat.up] * 1.1);
        if (nat.down && nat.up !== nat.down && mStat[nat.down]) mStat[nat.down] = Math.floor(mStat[nat.down] * 0.9);
        sample.megaData = {
          name: megaPokemon.name,
          dexNo: megaPokemon.dexNo,
          uniqueKey: megaPokemon.uniqueKey,
          type1: megaPokemon.type1,
          type2: megaPokemon.type2,
          abil: targetMega.abil,
          stone: targetMega.stone,
          requiredSkill: targetMega.requiredSkill || null,
          isPrimal: Boolean(targetMega.isPrimal),
          stat: megaData?.stat || mStat,
        };
      }
    } else {
      sample.megaData = null;
    }
    return sample;
  }
}

// 싱글턴 객체 생성 (전역에서 사용 가능)
const sampleList = new SamplePokemonList();
export default sampleList;

// 특성 이름으로 특성 객체 생성
function buildAbil(name) {
  return {
    ...(abilObject[name] || { text: "설명이 없습니다." }),
    name,
    used: false,
    usedOnce: false,
  };
}
