// 본 이야기 1막 「떨어진 별」: 장, 등장인물, 대사. 서버와 클라이언트가 같이 쓴다.
import { HAIR, EYE } from './characters.js';

// 대사에 나오는 인물. look 이 있으면 초상화를 그린다.
export const CAST = {
  prof: { name: '엘로딘 교수', look: { style: 'curtain', hair: '#c9cde0', eye: '#7a84a4', skin: 'fair', dept: 'magic', ears: 'elf' } },
  momo: { name: '행상인 모모', look: { style: 'wavy', hair: '#c95446', eye: '#e8962e', skin: 'peach', dept: 'magitech', ears: 'elf' } },
  sera: { name: '세라 윈터벨', look: { style: 'bob', hair: HAIR.brown, eye: EYE.green, skin: 'fair', dept: 'alchemy', ears: 'human' } },
  noel: { name: '노엘 아스테어', look: { style: 'long', hair: HAIR.silver, eye: EYE.violet, skin: 'peach', dept: 'magic', ears: 'elf' } },
  kai: { name: '카이 브람블', look: { style: 'spiky', hair: HAIR.black, eye: EYE.amber, skin: 'tan', dept: 'magitech', ears: 'human' } },
  umbra: { name: '그림자 결사의 마법사', look: { style: 'wolf', hair: '#2a2438', eye: EYE.red, skin: 'fair', dept: 'magic', ears: 'elf' }, shadow: true },
  shard: { name: '별빛', icon: '✦' },
  narr: { name: '' },
};

export const INTRO = [
  ['narr', '입학 첫날 밤. 기숙사 창밖으로 별 하나가 길게 꼬리를 끌며 숲으로 떨어졌다.'],
  ['narr', '이상하게도, 그 빛이 머릿속에서 떠나지 않는다. 꼭 누군가 부르는 것처럼.'],
  ['me', '…내일 엘로딘 교수님께 여쭤봐야겠어.'],
];

// goal: talk(말 걸기) / gather / kill / deliver / reach(지역 도착) / inspect(조사하기)
// npc: 보고할 사람 (없으면 목표를 채우는 순간 바로 끝난다) · end: 끝날 때 나오는 대사
export const CHAPTERS = ['별이 떨어진 밤', '학원의 친구들', '강가의 그림자', '버섯왕', '수정 골짜기', '별의 심장'];
export const STORY = [
  // 1장
  { ch: 1, title: '교수님께 인사', desc: '기숙사 공용실의 엘로딘 교수님께 말 걸기', goal: { type: 'talk' }, npc: 'prof', reward: { gold: 20, items: { potion: 2 } },
    end: [['prof', '어서 와요. 늦게 합격한 신입생이 있다더니, 당신이군요.'], ['prof', '어젯밤 별 하나가 별빛 숲으로 떨어졌어요. 학원이 세워진 뒤로 처음 있는 일이죠.'],
      ['me', '저도 봤어요. 꼭 저를 부르는 것 같았어요.'], ['prof', '…흥미롭군요. 일단 기초부터 해요. 숲 입구 초원에서 약초를 모아 와요.']] },
  { ch: 1, title: '첫 수업: 약초학', desc: '숲 입구 초원에서 약초 덤불 3번 채집하기', goal: { type: 'gather', target: 'herb', n: 3 }, npc: 'prof', reward: { gold: 20, exp: 15 },
    end: [['prof', '손이 빠르네요. 그런데 약초를 캐다가 이상한 빛을 보진 않았나요?'], ['me', '초원 한가운데에서 뭔가 반짝였어요.'], ['prof', '가서 확인해 봐요. 조심하고요.']] },
  { ch: 1, title: '반짝이는 빛', desc: '숲 입구 초원의 빛을 찾아 조사하기 (E)', goal: { type: 'inspect', obj: 'shard' }, reward: { exp: 20 },
    end: [['shard', '손끝이 닿자 차가운 별빛이 몸속으로 스며든다.'], ['shard', '「…별지기의 피를 이은 아이여. 별의 심장이 꺼져 간다…」'],
      ['me', '누, 누구세요?!'], ['shard', '빛이 사라지고, 손바닥에 작은 별 모양 흔적이 남았다.']] },
  { ch: 1, title: '별지기', desc: '엘로딘 교수님께 별의 목소리 이야기하기', goal: { type: 'talk' }, npc: 'prof', reward: { gold: 30, exp: 20, items: { bigPotion: 1 } },
    end: [['prof', '별지기… 그 이름을 다시 듣게 될 줄은 몰랐어요.'], ['prof', '오래전 이 숲에는 별의 심장을 지키던 마법사들이 있었어요. 사람들은 별지기라고 불렀죠.'],
      ['prof', '그 목소리가 들렸다는 건, 당신도 그 힘을 조금 물려받았다는 뜻이에요.'], ['prof', '이 일은 아직 비밀로 해요. 대신 믿을 만한 친구가 필요할 거예요. 학원 마당의 세라를 찾아가 봐요.']] },
  // 2장
  { ch: 2, title: '연금술학부 선배', desc: '학원 마당 온실 앞의 세라에게 말 걸기', goal: { type: 'talk' }, npc: 'sera', reward: { gold: 10 },
    end: [['sera', '아, 교수님이 말한 신입생? 반가워! 난 연금술학부 3학년 세라야.'], ['sera', '요즘 숲 슬라임이 이상하게 사나워졌어. 젤리도 탁하게 변했고.'],
      ['sera', '슬라임 젤리 좀 구해 줄래? 무슨 일인지 조사해 볼게.']] },
  { ch: 2, title: '탁해진 젤리', desc: '세라에게 슬라임 젤리 3개 가져다주기', goal: { type: 'deliver', items: { jelly: 3 } }, npc: 'sera', reward: { gold: 30, exp: 25, items: { potion: 2 } },
    end: [['sera', '역시… 젤리 속에 검은 실 같은 게 섞여 있어. 그림자 마력이야.'], ['sera', '그림자 마력은 오래전에 금지된 마법인데. 도서관의 노엘한테 물어보자.']] },
  { ch: 2, title: '도서관의 노엘', desc: '도서관 앞의 노엘에게 말 걸기', goal: { type: 'talk' }, npc: 'noel', reward: { exp: 15 },
    end: [['noel', '…세라가 보냈구나. 그림자 마력이라면 옛 기록에 있어.'], ['noel', '별지기들은 고요한 연못가에 비석을 남겼대. 직접 읽어 보는 게 빠를 거야.']] },
  { ch: 2, title: '연못가의 비석', desc: '숲 서쪽 고요한 연못가의 비석 조사하기 (E)', goal: { type: 'inspect', obj: 'tablet' }, reward: { exp: 25 },
    end: [['shard', '비석의 글자가 손바닥의 별 흔적에 반응해 빛난다.'], ['shard', '「별의 심장은 오래된 별나무 아래 잠들어 있다. 세 개의 문을 지나야 닿으리라.」'],
      ['me', '세 개의 문…? 노엘에게 알려야겠어.']] },
  { ch: 2, title: '세 개의 문', desc: '노엘에게 비석 내용 알려 주기', goal: { type: 'talk' }, npc: 'noel', reward: { gold: 20, exp: 10 },
    end: [['noel', '세 개의 문… 강가, 버섯 숲, 수정 골짜기를 말하는 걸 거야.'], ['noel', '그런데 카이가 너를 찾던데. 마공학부 녀석이야. 연습장 앞에 있을 거야.']] },
  // 3장
  { ch: 3, title: '라이벌', desc: '마법 연습장 앞의 카이에게 말 걸기', goal: { type: 'talk' }, npc: 'kai', reward: {},
    end: [['kai', '네가 그 신입생? 교수님이 너만 챙긴다는 소문이 있던데.'], ['kai', '실력부터 보자. 숲에서 슬라임 8마리. 누가 먼저 잡나 내기야!']] },
  { ch: 3, title: '내기', desc: '젤리 슬라임 8마리 물리치고 카이에게 돌아가기', goal: { type: 'kill', target: 'slime', n: 8 }, npc: 'kai', reward: { gold: 30, exp: 30 },
    end: [['kai', '…쳇, 제법이네. 인정할게.'], ['kai', '근데 반딧불 강가에서 검은 도깨비불을 봤어. 같이 가 볼래?']] },
  { ch: 3, title: '반딧불 강가로', desc: '별빛 숲 동쪽 반딧불 강가에 가기', goal: { type: 'reach', zone: 'river' }, reward: { exp: 10 },
    end: [['kai', '저기! 검은 불꽃이 떠다니잖아.'], ['kai', '건틀릿이 안 먹히면 어쩌지… 아니, 해 보자!']] },
  { ch: 3, title: '그림자 도깨비불', desc: '그림자 도깨비불 5마리 물리치기', goal: { type: 'kill', target: 'shade', n: 5 }, reward: { gold: 40, exp: 40, items: { bigPotion: 1 } },
    end: [['kai', '후… 이것들, 누가 일부러 풀어놓은 거야.'], ['kai', '그림자 결사라는 놈들 얘기 들어 봤어? 좋아, 이번 일은 나도 낄게. 혼자보단 둘이 낫잖아.']] },
  // 4장
  { ch: 4, title: '버섯 숲의 기척', desc: '강가 남쪽 버섯 숲에 가기', goal: { type: 'reach', zone: 'mush' }, reward: { exp: 10 },
    end: [['shard', '손바닥의 별 흔적이 뜨거워진다. 숲 깊은 곳에서 거대한 기척이 느껴진다.'], ['kai', '저 커다란 버섯… 왕관을 썼는데?!']] },
  { ch: 4, title: '첫 번째 문', desc: '버섯 숲의 그림자 버섯왕 물리치기', goal: { type: 'kill', target: 'shroomKing', n: 1 }, reward: { gold: 80, exp: 80 },
    end: [['shard', '버섯왕이 쓰러지자 검은 안개가 걷히고, 어딘가에서 첫 번째 문이 열리는 소리가 들린다.'], ['me', '하나 열었어. 세라에게 알려야겠다.']] },
  { ch: 4, title: '해독약', desc: '세라에게 포자 가루 3개 가져다주기', goal: { type: 'deliver', items: { spore: 3 } }, npc: 'sera', reward: { exp: 30, items: { bigPotion: 3 } },
    end: [['sera', '버섯왕을 쓰러뜨렸다고?! 대단해.'], ['sera', '포자 가루로 그림자 해독약을 만들었어. 수정 골짜기는 그림자가 더 짙을 거야. 꼭 챙겨 가.']] },
  // 5장
  { ch: 5, title: '별지기의 문양', desc: '노엘에게 마나 수정 3개 가져다주기', goal: { type: 'deliver', items: { crystal: 3 } }, npc: 'noel', reward: { exp: 30 },
    end: [['noel', '고마워. 수정에 별지기의 문양을 새겼어.'], ['noel', '이걸로 수정 골짜기의 룬 문을 열 수 있을 거야. 조심해.']] },
  { ch: 5, title: '룬 문', desc: '수정 골짜기의 룬 문 조사하기 (E)', goal: { type: 'inspect', obj: 'gate' }, reward: { exp: 20 },
    end: [['shard', '문양이 새겨진 수정을 대자, 룬 문이 천천히 열린다.'], ['umbra', '…역시 왔구나, 별지기의 아이.'],
      ['umbra', '별의 심장은 우리 그림자 결사가 가져간다. 방해하지 마라.'], ['me', '누구야?!'], ['shard', '검은 형체가 안개 속으로 사라지고, 그 자리에 그림자 도깨비불이 몰려든다.']] },
  { ch: 5, title: '골짜기의 그림자', desc: '그림자 도깨비불 8마리 물리치기', goal: { type: 'kill', target: 'shade', n: 8 }, reward: { gold: 60, exp: 60 },
    end: [['shard', '마지막 도깨비불이 흩어지고, 골짜기에 다시 수정 빛이 돌아온다.'], ['me', '별나무로 가야 해. 서두르자.']] },
  // 6장
  { ch: 6, title: '오래된 별나무', desc: '숲 남쪽 끝 오래된 별나무에 가기', goal: { type: 'reach', zone: 'startree' }, reward: {},
    end: [['umbra', '늦었다. 별의 심장은 이미 그림자에 물들었다.'], ['umbra', '깨어나라, 별의 수호자여. 저 아이를 막아라!'], ['shard', '별나무 아래에서 그림자에 물든 수호자가 일어선다.']] },
  { ch: 6, title: '그림자 수호자', desc: '별나무 아래의 그림자 수호자 물리치기', goal: { type: 'kill', target: 'guardian', n: 1 }, reward: { gold: 120, exp: 120 },
    end: [['shard', '수호자를 감싸던 그림자가 부서지고, 별나무에 은은한 빛이 돌아온다.'], ['shard', '「…고맙다, 별지기의 아이여. 하지만 심장의 조각 하나는 이미 빼앗겼다.」'],
      ['me', '그림자 결사… 교수님께 알려야겠어.']] },
  { ch: 6, title: '별지기의 후계자', desc: '엘로딘 교수님께 돌아가기', goal: { type: 'talk' }, npc: 'prof', reward: { gold: 200, exp: 100, items: { bigPotion: 3 }, furn: { lamp: 1 } },
    end: [['prof', '…해냈군요. 별나무가 다시 숨을 쉬는 게 여기까지 느껴져요.'], ['prof', '하지만 그림자 결사가 심장의 조각을 가져갔다면, 이건 시작일 뿐이에요.'],
      ['prof', '오늘부터 당신은 별지기의 후계자예요. 세라, 노엘, 카이와 함께라면 해낼 수 있을 거예요.'], ['narr', '1막 「떨어진 별」 끝. 이야기는 계속됩니다.']] },
];

// 과제와 상관없이 말을 걸면 하는 말
export const IDLE_TALK = {
  sera: ['온실 약초가 요즘 잘 자라. 너도 하나 가져갈래?', '물약은 넉넉히 챙겨. 연금술사의 첫 번째 규칙이야.', '버섯 숲 포자는 꼭 장갑 끼고 만져!'],
  noel: ['…책 읽는 중이야. 조용히.', '별지기 기록은 반쯤 불에 타 있어. 누가 일부러 그런 것 같아.', '수정 골짜기는 Lv 7은 돼야 안전해.'],
  kai: ['오늘도 내기할래? 아, 바쁘다고?', '포탑 개량 중이야. 이번엔 진짜 안 터져.', '그림자 결사… 반드시 잡는다.'],
};
export const NPC_PLACE = { prof: '기숙사 공용실', sera: '학원 마당 온실 앞', noel: '학원 마당 도서관 앞', kai: '학원 마당 마법 연습장 앞' };
