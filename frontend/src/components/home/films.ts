export const filmSrc = (id: string) =>
  ['sky', 'eclipse'].includes(id) ? '/heroes/' + id + '.webp' : '/heroes/' + id + '.jpg';
export const films = [
  ['eclipse', '赤日远征', '科幻影像', '在最后一束光消失前，启程去下一颗星球。', 'comic-5'],
  ['sky', '云海来信', '奇幻绘境', '在云层的尽头，遇见另一片海。', 'comic-4'],
  ['comic', '竹影惊鸿', '武侠分镜', '竹林深处，一道刀光划开雨幕。', 'comic-2'],
  ['guochao', '云上造物', '东方美学', '让齿轮与祥云在一幅画里相遇。', 'guochao-2'],
  ['portrait', '窗边的光', '人像摄影', '柔和的侧光，留住一个安静的午后。', 'portrait-1'],
  ['music', '声波入梦', '音乐视觉', '把节拍写成光轨，勾勒声音的形状。', 'music-2'],
  ['pet', '日光小憩', '萌宠写真', '用温暖的自然光捕捉毛茸茸的日常。', 'pet-1'],
];
