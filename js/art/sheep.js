// 🐑 Crna ovca — crtež ovce (bela ili crna; mirna, srećna, tužna). Stilovi: css/games-b2.css („ANIMACIJE“).

// Ovca: runo od „oblačića“, tamna glava sa ušima, četiri noge. black = crna ovca; mood: '' | 'happy' | 'sad'.
export function sheepArt({ black = false, mood = '', cls = '' } = {}) {
  return `
    <svg class="sheep-art ${black ? 'black' : ''} ${mood} ${cls}" viewBox="0 0 220 180" aria-hidden="true">
      <g class="sh-legs"><path d="M72 128 V166 M98 132 V168 M132 132 V168 M156 128 V166"/></g>
      <path class="sh-tail" d="M186 92 q22 -6 18 14 q-10 8 -20 0 Z"/>
      <path class="sh-wool" d="M70 136 C44 140 30 120 42 104 C26 92 34 66 56 64 C56 42 86 32 100 46 C112 28 144 30 150 50 C172 44 192 62 182 82 C200 96 192 124 170 126 C166 144 138 148 128 136 C114 150 84 150 70 136 Z"/>
      <path class="sh-shade" d="M150 52 C170 46 190 62 182 82 C200 96 192 124 170 126 C166 142 142 148 130 138 C162 128 176 84 150 52 Z"/>
      <path class="sh-curl" d="M96 70 q12 -10 22 0 M120 104 q12 -10 24 0 M82 108 q10 -8 20 0"/>
      <g class="sh-head">
        <path class="sh-ear" d="M30 66 C12 60 6 74 14 84 C24 88 32 82 36 74 Z"/>
        <path class="sh-ear" d="M84 62 C100 52 110 64 104 76 C94 82 86 78 82 70 Z"/>
        <path class="sh-face" d="M32 62 C32 46 82 44 84 62 C88 92 78 124 58 124 C38 124 28 92 32 62 Z"/>
        <path class="sh-tuft" d="M36 58 C36 40 52 36 58 46 C64 34 82 40 80 58 C66 52 50 52 36 58 Z"/>
        <g class="sh-eyes"><ellipse class="sh-white" cx="46" cy="78" rx="8" ry="9"/><ellipse class="sh-white" cx="70" cy="78" rx="8" ry="9"/><circle class="sh-pupil" cx="48" cy="80" r="4"/><circle class="sh-pupil" cx="72" cy="80" r="4"/></g>
        <path class="sh-smile-eyes" d="M38 80 q8 -10 16 0 M62 80 q8 -10 16 0"/>
        <path class="sh-nose" d="M52 100 h12 l-6 7 Z"/>
        <path class="sh-mouth m-calm" d="M50 112 q8 6 16 0"/>
        <path class="sh-mouth m-happy" d="M46 108 q12 16 24 0 Z"/>
        <path class="sh-mouth m-sad" d="M50 116 q8 -7 16 0"/>
      </g>
    </svg>`;
}
