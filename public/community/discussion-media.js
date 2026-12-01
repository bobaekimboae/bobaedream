/* 네이버 토론형 피드와 상세 화면이 같은 사진을 쓰도록 하는 공용 자료.
   ratio = 원본 사진의 가로 ÷ 세로 (media/discussion-scenarios-v2 실제 파일에서 잰 값). */
(function(){
  'use strict';
  var root='media/discussion-scenarios-v2/';
  var version='20261016scenario3';
  var related={
    1:[1],
    2:[2,14,22,27],3:[3,21,13],4:[4,5,12,18,30],5:[5,4,12,18,30],6:[6],
    7:[7,10,28,16],8:[8,25],9:[9,24,29],10:[10,7,28,16],11:[11,15,19,23,20],
    12:[12,4,5,18,30],13:[13,21,3],14:[14,2,22,27],15:[15,11,19,23,20],
    16:[16,10,7,28],17:[17,25,30],18:[18,12,4,5,30],19:[19,23,15,11,20],
    20:[20,11,15,19,23],21:[21,13,3],22:[22,14,2,27],23:[23,19,15,11,20],
    24:[24,9,29],25:[25,8,17],26:[26],27:[27,14,22,2],28:[28,7,10,16],
    29:[29,24,9],30:[30,17,12,18,4,5],
    31:[31,37,51],32:[32,54,48,49],33:[33,42,59,60],34:[34,52,45],35:[35,46,57],
    36:[36,39,44,47,58],37:[37,31,51],38:[38,44,47],39:[39,44,36],40:[40,33,42],
    41:[41,50,55],42:[42,33,60],43:[43,56],44:[44,39,36,47],45:[45,52,34],
    46:[46,35,57],47:[47,44,36],48:[48,49,32,54],49:[49,48,32],50:[50,41,55],
    51:[51,31,37],52:[52,34,45],53:[53],54:[54,32,48],55:[55,41,50],
    56:[56,43],57:[57,35,46],58:[58,36,39],59:[59,33,42],60:[60,33,42,59]
  };
  var ratio={1:1.4988,2:0.5628,3:0.75,4:1,5:1.3333,6:0.6667,7:0.7507,8:1,9:1.4988,10:0.75,11:0.7507,12:1,13:1.3333,14:0.7507,15:1,16:1.3333,17:0.75,18:0.75,19:1,20:0.75,21:0.75,22:1,23:1.3333,24:1.4988,25:1,26:0.6667,27:0.75,28:1,29:1.3333,30:0.75,31:0.75,32:0.6667,33:0.5628,34:0.5628,35:0.6667,36:0.5628,37:0.5628,38:0.5628,39:0.5628,40:0.6667,41:0.5628,42:0.6667,43:0.6667,44:0.75,45:0.5628,46:0.6667,47:0.5628,48:0.6667,49:0.6667,50:0.75,51:0.5628,52:0.75,53:0.5628,54:0.6667,55:0.5628,56:0.5628,57:0.6667,58:0.6667,59:0.5628,60:0.6667};
  var video={
    8:'https://bobaekimboae.github.io/bobaedream-media-3/community/media/car-driving-road-v01.mp4',
    11:'https://bobaekimboae.github.io/bobaedream-media-3/community/media/car-sunset-drive-v01.mp4',
    14:'https://bobaekimboae.github.io/bobaedream-media-3/community/media/car-driving-road-v01.mp4',
    20:'https://bobaekimboae.github.io/bobaedream-media-3/community/media/car-desert-drone-v01.mp4',
    34:'https://bobaekimboae.github.io/bobaedream-media-3/community/media/car-driving-road-v01.mp4',
    37:'https://bobaekimboae.github.io/bobaedream-media-3/community/media/car-sunset-drive-v01.mp4',
    53:'https://bobaekimboae.github.io/bobaedream-media-3/community/media/car-driving-road-v01.mp4',
    57:'https://bobaekimboae.github.io/bobaedream-media-3/community/media/car-desert-drone-v01.mp4'
  };
  function src(id){return root+'post-'+String(id).padStart(2,'0')+'.webp?v='+version;}
  /* 게시글 하나의 사진 목록: [{src, ratio}] (최대 6장) */
  function photosFor(post){
    if(!post||post.local)return [];
    /* 전용 테이블 게시판(자동차뉴스 등) 글은 테이블에 적힌 사진을 그대로 쓴다(비율은 화면에서 잰다) */
    if(post.boardTable){
      var own=(post.images&&post.images.length?post.images:[post.thumb]).filter(Boolean);
      return own.slice(0,6).map(function(src){return {src:src,ratio:0,mediaId:0};});
    }
    var count=Number(post.photos)||0;
    if(count<=0)return [];
    var id=Number(post.id);
    if(!related[id]){
      return post.thumbnail ? [{src:post.thumbnail,ratio:0,mediaId:0}] : [];
    }
    return related[id].slice(0,Math.min(6,count)).map(function(mediaId){
      return {src:src(mediaId),ratio:ratio[mediaId]||1,mediaId:mediaId};
    });
  }
  window.BBM_DISCUSSION_MEDIA={photosFor:photosFor,videoFor:function(post){return post&&!post.boardTable?video[Number(post.id)]||'':'';}};
})();
