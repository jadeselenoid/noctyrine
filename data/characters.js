const CHARACTERS = [
  {
    id: "vanesha",
    title: "Anak Peramu Sarrowen",
    name: "Vanesha Mornhaven",
    image: "assets/images/characters/vanesha.webp",
    images: [
      {
        src: "assets/images/characters/vanesha.webp",
        label: "Unmasked",
        chapter: "prolog"
      },
      {
        src: "assets/images/characters/vesper.webp",
        label: "Masked",
        chapter: "bab-7"
      }
    ],
    text: "Anak peramu dari Tanah Rendah Sarrowen yang melihat ayahnya dieksekusi pada umur dua belas tahun. Ia menempa topeng baja dari pelat peti mati ayahnya, mengenakan jubah ungu amaranth, dan memakai nama Vesper supaya bisa mendekati Wangsa Drakhal.",
    role: [
      {
        text: "Peramu",
        chapter: "prolog"
      },
      {
        text: "Asisten Fakultas Bayang",
        chapter: "bab-11"
      },
      {
        text: "Penasihat Ritual Mahkota",
        chapter: "bab-29"
      }
    ],
    power: [
      {
        text: "Akar: memindahkan sakit",
        chapter: "bab-1"
      },
      {
        text: "Bayang: menggambar lingkar",
        chapter: "bab-13"
      }
    ],
    chapter: "prolog",
    titles: [
      {
        text: "Anak Peramu Sarrowen",
        chapter: "prolog"
      },
      {
        text: "Vesper dari Mereth",
        chapter: "bab-7"
      },
      {
        text: "Ahli Ritual Mahkota",
        chapter: "bab-29"
      }
    ]
  },
  {
    id: "elysia",
    title: "Pewaris Takhta Valdenmar",
    name: "Elysia Drakhal",
    image: "assets/images/characters/elysia.webp",
    text: "Anak tunggal Raja Tyrion. Rambutnya hitam bergelombang dengan pita merah, dan pisau upacara di pinggangnya tidak pernah ia tarik. Ia dididik untuk ditakuti, dan harus memutuskan sendiri ratu seperti apa yang ia inginkan.",
    role: [
      {
        text: "Pewaris takhta",
        chapter: "bab-6"
      },
      {
        text: "Murid Kolese Ordhallen",
        chapter: "bab-12"
      },
      {
        text: "Ratu",
        chapter: "bab-25"
      }
    ],
    power: [
      {
        text: "Mengecap perih dan ingatan dari darah",
        chapter: "bab-25"
      }
    ],
    chapter: "bab-6",
    titles: [
      {
        text: "Pewaris Takhta Valdenmar",
        chapter: "bab-6"
      },
      {
        text: "Ratu Valdenmar",
        chapter: "bab-25"
      }
    ]
  },
  {
    id: "marithe",
    title: "Penjaga Lingkar Ketujuh",
    name: "Marithe Mornhaven",
    image: "assets/images/characters/marithe.webp",
    text: "Ibu Vanesha, perempuan berjubah ungu tua yang memimpin Lingkar Ketujuh. Pada malam kedua puluh enam Musim Abu ia membuat perjanjian di tengah dua belas lilin yang menyala dan membayarnya dengan namanya sendiri, sehingga selama tujuh belas tahun tidak seorang pun, termasuk anaknya, bisa menyebut nama itu.",
    role: [
      {
        text: "Penjaga Lingkar",
        chapter: "prolog"
      }
    ],
    power: [
      {
        text: "Membuka lingkar besar",
        chapter: "prolog"
      },
      {
        text: "Membayar dengan nama",
        chapter: "bab-4"
      }
    ],
    chapter: "prolog",
    titles: [
      {
        text: "Penjaga Lingkar Ketujuh",
        chapter: "prolog"
      }
    ]
  },
  {
    id: "alaric",
    title: "Peramu Tanah Rendah",
    name: "Alaric Mornhaven",
    image: "assets/images/characters/alaric.webp",
    text: "Ayah Vanesha, lelaki kurus dengan punggung sedikit membungkuk dan tangan yang selalu dingin. Ia mengajari anaknya memindahkan sakit ke daun, dan berkali-kali melanggar aturannya sendiri dengan menanggung sakit orang lain di tubuhnya.",
    role: [
      {
        text: "Peramu",
        chapter: "bab-1"
      },
      {
        text: "Penyembuh",
        chapter: "bab-2"
      }
    ],
    power: [
      {
        text: "Akar: memindahkan sakit ke daun",
        chapter: "bab-1"
      }
    ],
    chapter: "bab-1",
    titles: [
      {
        text: "Peramu Tanah Rendah",
        chapter: "bab-1"
      }
    ]
  },
  {
    id: "ilva",
    title: "Perempuan dari Rawa Kelmoor",
    name: "Nenek Ilva",
    image: "assets/images/characters/ilva.webp",
    text: "Perempuan buta yang menyimpan nama seluruh anggota sekte di dalam kepalanya, karena sekte dilarang menulis daftar. Ia tinggal di rumah perahu di rawa Kelmoor dan memanggil Vanesha dengan sebutan Nak.",
    role: [
      {
        text: "Pengingat nama sekte",
        chapter: "bab-10"
      }
    ],
    power: [
      {
        text: "Menghafal setiap nama",
        chapter: "bab-10"
      },
      {
        text: "Membaca tali bersimpul",
        chapter: "bab-10"
      }
    ],
    chapter: "bab-2",
    titles: [
      {
        text: "Perempuan dari Rawa Kelmoor",
        chapter: "bab-2"
      },
      {
        text: "Yang Mengingat",
        chapter: "bab-10"
      }
    ]
  },
  {
    id: "rhoswen",
    title: "Guru Besar Fakultas Bayang",
    name: "Dame Rhoswen Vael",
    image: "assets/images/characters/rhoswen.webp",
    text: "Perempuan bertubuh kecil dengan rambut hitam sependek lelaki dan tangan penuh bercak putih. Bicaranya tajam, tetapi ia menerima Vesper tanpa memintanya menjelaskan topengnya.",
    role: [
      {
        text: "Guru Besar Kolese Ordhallen",
        chapter: "bab-11"
      }
    ],
    power: [
      {
        text: "Bayang: mengajarkan lingkar",
        chapter: "bab-13"
      }
    ],
    chapter: "bab-11",
    titles: [
      {
        text: "Guru Besar Fakultas Bayang",
        chapter: "bab-11"
      }
    ]
  },
  {
    id: "tyrion",
    title: "Yang Bertangan Besi",
    name: "Tyrion Drakhal",
    image: "assets/images/characters/tyrion.webp",
    text: "Raja Valdenmar, Penjaga Delapan Kadipaten, dan ayah Elysia. Ia memerintah dengan rasa takut selama puluhan tahun. Hal yang paling mengganggu Vanesha adalah wajahnya yang ternyata biasa saja.",
    role: [
      {
        text: "Raja Valdenmar",
        chapter: "bab-6"
      }
    ],
    power: [
      {
        text: "Pemegang Jantung Besi",
        chapter: "bab-6"
      }
    ],
    chapter: "bab-6",
    titles: [
      {
        text: "Yang Bertangan Besi",
        chapter: "bab-6"
      }
    ]
  },
  {
    id: "crest",
    title: "Marsekal Valdenmar",
    name: "Iovan Crest",
    image: "assets/images/characters/crest.webp",
    text: "Panglima kerajaan yang kurus, dengan rambut kelabu dipangkas pendek. Suaranya tenang dan sopan sempurna, dan selama sembilan belas tahun tidak seorang pun di istana pernah mendengarnya meninggikan suara.",
    role: [
      {
        text: "Marsekal",
        chapter: "bab-13"
      },
      {
        text: "Pelindung Mahkota",
        chapter: "bab-25"
      }
    ],
    power: [
      {
        text: "Memegang seluruh garnisun",
        chapter: "bab-13"
      }
    ],
    chapter: "bab-13",
    titles: [
      {
        text: "Marsekal Valdenmar",
        chapter: "bab-13"
      }
    ]
  },
  {
    id: "hett",
    title: "Kanselir Valdenmar",
    name: "Ambrose Hett",
    image: "assets/images/characters/hett.webp",
    text: "Penasihat dua orang pemegang takhta, dengan suara merdu dan kebiasaan memutar cincin jabatannya. Ia menghitung setiap langkah Ratu sebelum orang lain sadar ada yang perlu dihitung.",
    role: [
      {
        text: "Kanselir",
        chapter: "bab-26"
      }
    ],
    power: [
      {
        text: "Penasihat takhta",
        chapter: "bab-26"
      }
    ],
    chapter: "bab-26",
    titles: [
      {
        text: "Kanselir Valdenmar",
        chapter: "bab-26"
      }
    ]
  },
  {
    id: "teo",
    title: "Mahasiswa Fakultas Akar",
    name: "Teodric “Teo” Lorch",
    image: "assets/images/characters/teo.webp",
    text: "Anak tukang kayu dari Harrowmere yang masuk Kolese karena Dame Rhoswen melihatnya menyembuhkan kuda. Ia orang pertama yang menyapa Vesper di Kolese, dan tidak keberatan ketika Vesper tidak mau menyebut nama keluarganya.",
    role: [
      {
        text: "Mahasiswa",
        chapter: "bab-11"
      },
      {
        text: "Tukang kayu",
        chapter: "bab-11"
      }
    ],
    power: [
      {
        text: "Akar: menyembuhkan",
        chapter: "bab-11"
      }
    ],
    chapter: "bab-11",
    titles: [
      {
        text: "Mahasiswa Fakultas Akar",
        chapter: "bab-11"
      }
    ]
  },
  {
    id: "lirren",
    title: "Pendeta Tungku",
    name: "Lirren Hale",
    image: "assets/images/characters/lirren.webp",
    text: "Pendeta Tungku Corvhein yang masih muda, cucu pendeta yang membacakan eksekusi di Lapangan Abu. Ia dipanggil Ratu untuk ditanyai tentang tata cara, lalu ikut menyelidiki dengan sekotak garam yang ia takar tiga kali.",
    role: [
      {
        text: "Pendeta Tungku",
        chapter: "bab-35"
      }
    ],
    power: [
      {
        text: "Menakar garam lingkar",
        chapter: "bab-35"
      },
      {
        text: "Ahli tata cara",
        chapter: "bab-35"
      }
    ],
    chapter: "bab-35",
    titles: [
      {
        text: "Pendeta Tungku",
        chapter: "bab-35"
      }
    ]
  },
  {
    id: "seril",
    title: "Pelayan Pribadi Ratu",
    name: "Seril Ovenna",
    image: "assets/images/characters/seril.webp",
    text: "Pelayan Elysia selama sebelas tahun. Pada umur dua belas ia bekerja sebagai pengangkut magang di Lapangan Abu, dan sejak itu menyimpan satu keping tembaga yang tidak pernah berani ia belanjakan.",
    role: [
      {
        text: "Pelayan istana",
        chapter: "bab-32"
      }
    ],
    power: [
      {
        text: "Saksi eksekusi tahun 1186",
        chapter: "bab-32"
      }
    ],
    chapter: "bab-32",
    titles: [
      {
        text: "Pelayan Pribadi Ratu",
        chapter: "bab-32"
      }
    ]
  },
  {
    id: "davic",
    title: "Juru Tulis Istana",
    name: "Davic Orne",
    image: "assets/images/characters/davic.webp",
    text: "Juru tulis berumur enam puluh tujuh tahun yang bekerja di istana selama empat puluh satu tahun. Ia membeli tintanya sendiri karena tidak suka tinta mahkota, dan namanya tercatat di dalam daftar yang ia salin.",
    role: [
      {
        text: "Juru tulis",
        chapter: "bab-30"
      }
    ],
    power: [
      {
        text: "Menyalin arsip mahkota",
        chapter: "bab-30"
      }
    ],
    chapter: "bab-30",
    titles: [
      {
        text: "Juru Tulis Istana",
        chapter: "bab-30"
      }
    ]
  },
  {
    id: "maren",
    title: "Adipati Greymarch yang Dicatat Meninggal",
    name: "Maren Holt",
    image: "assets/images/characters/maren.webp",
    text: "Lelaki tua berumur tujuh puluh satu tahun dengan rambut kelabu pendek dan tangan kiri yang kehilangan tiga jari. Ia duduk di kursi rotan di sudut rumah perahu Kelmoor, dan menjawab pertanyaan Vanesha dengan kesabaran orang yang sudah lama menunggu lawan bicara yang pantas.",
    role: [
      {
        text: "Mantan Adipati Greymarch",
        chapter: "bab-42"
      },
      {
        text: "Anggota Lingkar Ketujuh",
        chapter: "bab-42"
      }
    ],
    power: [
      {
        text: "Menawar, mencatat, dan menagih",
        chapter: "bab-42"
      }
    ],
    chapter: "bab-42",
    titles: [
      {
        text: "Adipati Greymarch yang Dicatat Meninggal",
        chapter: "bab-42"
      }
    ]
  }
];
