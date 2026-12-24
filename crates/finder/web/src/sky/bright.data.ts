// The stars anyone can see without a telescope, the figures they make and the names people
// know. Written by scripts/make-bright.py from the Hipparcos catalogue (ESA, 1997): change
// it there, not here. Numbers are in base 36 to keep the page small.

/**
 * Every star to magnitude 4.6, and the fainter ones a figure needs, brightest first. Seven
 * digits a star: right ascension, then declination from the south pole, both for the year
 * 2000 in steps of 0.02°, then tenths of a magnitude above -2, as RRRRRDDDDMM.
 */
export const STARS = `
2br6y4m27db80i4wvunyz51sftzw6ewzx001thhonp1t1967y2mybrbw0k71s1c21fr1ps4ug3f6m6u6ft0c4ac41341l1rgc14mgobw65ojrz47
2o71po47wt49m44epatzk74nf3dc51sfu0a3hs4gy22ejrw332lza1i44bant9061t8h5k1v7vy6g1vgvu4s36d2mf11xime6d7ml4iv91yfyl75
2t77z8a4g0ogxa16902mi6c9ipyy3t7oc3a2gkf1ue4r2yr0f2vvmwbf62kls7z22c0h835sijg172a7x6o730h5x0b71dtrlv0vdyi6s274hfzk
39cf6vo0qazdm43k6h62g090oyks6ip57gs4v105yl01qv9yp0efjg6l1zwbwnh545duqx7tp4xax623i61512wpk3d0pmmmkp42l422l0bqkhey
4dfhlru2rz6osa3769zca5d8p6fu35ag9hm4m7ch5u70oiitq08dp1hi66kyt4i1wn2ila01wwtzj4pi3k0n5ij2lnz5styehb52bj5av50zx11n
3stysfb52ydlk37hm352s63nbdto05g0q3443ky9ao5x0n27o7y2je7g2jt3p897cbq2td3877ba975n3w2x7ya8ndp11ojj1p5q4zagt4sq7qtp
3vcy9mu5jl6n9i1wsdjg246keixq484gtt66k7wpba59l0ih65f7hl420npi1dq1y84icf22dry9f4bykrjr0hra7rj4skgg6755rdrhn1pee8pz
3pppyir4cja197618ea7v2ida5ib6blpvdf6t8ia975lfbhiz5nfjxcf3ox3jov4dgtkbj1xcnk044li2g7k546b1yw63ul9ao1rn93go5opvg20
5xwa9hc47yzif0615opvg5dbh2l41vv0y885r02ckw05dj8sk5pvzw9g6d24hl002qjsn02ssem045hg91v41cf0two6039f3w61g3kjs1b1l0ok
4hp9v0w7i7fyjs0ok7r3d6sz31r9276e2zd59yj4m17opakzx10un3l16lox8c52kfu77d4gfif015i8cfa11d6fn515mugf297ezyzut127qp2l
3ddiwtl7tsccsd2cqtbo54b0nsm17m2t32a1d7grva1xtel9i3d49hyu68h6vq64l678cm64pf0dm6ksvk8m0qsa6ly3ug9zvq5acn5nm5t6g3re
7jmkymq1a3puk626ml55y2fgja7646y6i9i1qfxoym4eek4mm50ak0ge6q121sq70ff4eu2bidxl33knt26n6ma0wn36awox6z32oj2fb3qanouz
3zu1s9z73ukd6720k2g5v33h8dvv5ul00w35xzajsb55w5ccf37zq9er3a32igk5xzbtxg2a8c8ck3afau045woz4bg6gpp46k1rd9ovw52fnan4
1nxbut01r5c8ko5ue1tvc6563h787b5y9mo85fmlm45ah2kjo5m931x46bo6hnk7eerjtw2cdokow6yetqgw2kv5xxs4uz8wks56wil506jgpguk
1azi6h1085a7y95zexx4t7w6j9vt1spbna53ivrq4t5b85r111kn9dtx3mnjgb925i9at5603urh50dnwop112aoajh481pnit5xdnnct672n8xt
6l42ch11glddx13ve4l692p0npx50nnubxd1v33jmt2bsgznd2xhqtth6oya7na5ar6i8u30wtqju4ofk1n21xabip63jksv3u4gcfi9a7n533jy
1jjkxwu0ia0zla1drsaqy4rhku2e58l5xde75g1oba7tgdlxa0ne7qrm5ihu1l264ha7n275da7wu35wfn063ji2s366kyrvzq3jl41cf0a6lfdf
0e6h1f72qkjgar599tuq70xrfpfz4ri66l33hkecm75rbzsxb0li7g6r2f6eh3n3w9qgg356gmx7b6cubnhb7ux6iy72cq9tz72j02yfn7v5v6tb
6vteuw37v84gqn1a5xezr3c53fqb3fe6x7r6hmmfbr6j7m7aj7n0623j1jjlan72un6qxf3z9aybn5gbcklz62n2h4v1hbnj6n1zqd0pf4xo8hez
6bn7q9n6xw6ak3040x18k0s7tmiw3wg53do5ta0ph02o12zo834dz4rk508qv385aknn2s2ikl3pw6zteboc0k9quw41tnvshc1z7vrh842xksbs
499f57c0hddww42dchzrk2zkf9m839zjoss5dpsvcc61apig00z5ioxg16cgapg3i84kgw4hq7vyc64bnek80ixf6hw1be348k2o6un4w5tqodo0
7xovy8o41v9pew73u5kds1hphsrh3a5t48d5flsyd168n33ut7qu9yg55bti5lx5e1pd454ukmtrp77ejd6l1o7g2uh308w5kt6tgv7ad7z8nw4d
07nhop10nzencp1qji00x3czu7v941z6ksd7grn6ud1592e1566t8hsx80uhk611ou27n521om8mx2pmn2np5gkax8p68smegx6v3rtc9180j3id
1ahxpsx22c1h9t79igdzt16ubdmt537tu3p65xrhdl7h26he97vrobjx0n1ld1x5mzy4757bjo2pt34hv2ce64rxc061wysit620n37lm28drk3u
6kneuge6ptdyom7rcvs9e0zaynva1akdffy1idbcda1y12ojm2wk0yim2zmto9m5sqwl0q749mz7e7dzlqzq7mcerqu2gmo2522k5rx8i3e6h0q2
3r3pcxa525rczm75xp18e136ucfq3r2717q3w7ck0e13poax22munq6y5d98vmu6n7x2yi6yw8ei61kyn8ru3lsl87a5ew8hbq852fq0m0p8tf1u
37jntca3yyak9i5oukto6630y0xm3lfm6jm4tah1dy53jhtxm1acwpwq1adsk1u1jizima32ly7563mtpe7i3nqvi664bk54zy68tvbr66a45sqe
6tmz2vi1gigdr21zsmvba26zobfu3j2zx424brpjse4cmwuda5hqlwbq6c644y26ejrcbe0bqi3pb1licagv1wh0etv5lnh4ln5pde0zr66hy493
7pda8d31ap2xzn30qps434tdfwzv52jzoqn5htg97b6uix2c301ydw6n0nh5t4v3ejh0kb58isjx37zfqik310h1htj2dmg4qv36m7ufv48yvqsn
6vbliur3bvjbgn3wsixuf4no1y4j1e9mlqv2wjm71b4amv7m35746vzb5dej2e75mjybnf5uxrfxv6o5n5qz7brb71f05ff5630ivfz5f1015edf
1l4ohrf2nh5ahf3u7mu6v5jvax8n67ela470e55cdf2nd60gj2nw5syz30hdq4b77wp1o30pj59342a0o5uo1fetzis228rwmw33rximo35yt0gs
6ocpib46om8usw6z9xh78821a9iw1ikwgbc20ogidc2iat41g2zious8479ek105gldpgo6w7fcus7qxpwc07uiippw1der9c47fikx2k0ot9lck
25i67s43l2xy5w4mgvf3480w39n0345aw6k3xe5ih05ky086w0lg0usk1n15cps2foeog02hw1osg52bk69w5iumjd85mk9f186g5x1uo725h1hg
31opgco46l2qv06jlf1ps6k0u3740se13wc1qqp9z830wap504g4idog68eb8ps72xzszk89jny6g1g2hh8441x9usk4yve6oc7s73ho4133vos1
2v2eshh30eth4t3wtauxt4rh5k854xwlfg551hr9757v517cd1pa63q52m9dvld3xl7oxp48gtj0548ndpxp52onzox5us5j454wyr4yl57w6ga5
59oftgd7qxfdxt09ssuzl0tb2ebt0wzg0r111pnfeh2dmhfl13arh1ux3se9ild6ipy62p79pf1at7d1sked1xnezgt5g4v47t0k0skyt0xypu3l
2ozzzap6d80ad16lqnkhd0x7ns7d2flx2ad2z0t1093e9tpbp3nd3a1x421u2g15dnb1ml6lmhosx7xgv4k50wzu3rt1gp9vbx22xcatx45xczr5
6v3mn5l76slphh7r1ah1d1uywxkl28f1chl5h6v4fx75lqo997uemv8985k6clt17lpnt51asni012z0y8td469n8fl5cvm51p5hyz6317hppfit
7o74nc92ha3gsq5zrmoky85n9o0i23ahaoq2kusk0260boukq5jcvhai06ucexm1bfoykm7ocy3ru4wbiruu4x1vvwu5pzjqqq7o01iji7tab7qm
4rh06bm6gpu7lm1we5olu2ql841a3lsvgey5piihyu7ujocy67wg0f2a1785q821iv6uvu5rzcbvq727cu867dyaa4e0z9pwu61awoh4y2pucwii
5jtgw5q5o1xts26bk8eui6h12qka6i2ew2i6ijdn9e75ixia67c3bixi8090ycy0463xhe2ns5yvy4jpd4ie4qp0yda4u07crm5kadsga5rcu6wu
6kzvb227hhgwwq7i5uo4y0e8job60udttii0xxxn4q48mqn864btesym5oy1hsi63fnjwe80kxat20foh70e1ezczza1kzyh321l7sfxm1rwrmye
2vybmwa4fw84sq4zcqb9u7hvrkge0edse7r0lseibb15d653f1871k6f1gxb8gn1ot26yr33brlv762f9cm767l71rj7lopn3f0d0umu30y3yjp3
1gtx3s31lif5xz1mcte2n4io7wxf59w7mg76ogvi8f75q157r832vesr1j2c45f3bbjf133lnbajv60itfx76yv2l6n7d2vi937mygndn7ypjmkv
18ubtsv1u2qy5f3o5qjtr43djo375f6idav5owb4qb7m7j3lj7ref8bv856lewr0c4l8f30umxc971akbhjf1b9qh1n1iwd97322ezr4j3060won
3rjfl6r4035ybv42pn4m34bhbysn4xur59f6zqf5t72zms9nj4z7hrmb5b4iu5f5k02db774027v718rhs6v1lzla9b1wowuc725lungb30tsfiz
3a6voqn45h2kev4jbn1pf4ryvc3r54bl06b5z61pzb2knkwjr4fttgkz4z28yuz5y1iroj691c22b6bdkv2z07mu38n07zbpw30eppwsj1za4uxf
290c9wj2vhw01z36z4yt73b8rofz4u0nqi75dxhykv60cdbfv6gjc9rj6gzybs37hohoaj7qzrz0313m8x6f1o3aecj29nh0gb2e9ww0j2sv911v
318qcf34afczlv59qwmg361jhd1v6c2am3n6n2ijsr7hrwvmr06inops08ysfgs0rht0s817jfonk1elkzyo1ojwzvw1sr4aok21ww1mo2e1cqcc
2t07j4s4uwtm846r9mfdc00f4u6425ul8582ip84gg3sh64c4692rz786w0zmf44jaz5246xx75c882oi41c843njs40ni5n9g1bglam81x7xqig
219u3e027cahwo2rp6uv83hojns056no0pg5tmnz285z7t4uo6ryop8k6s5tuew7ckwkwg0bu135o2orq3os2t3qe146j1ix8o7kgaqu02cq7ki4
2h4tuy84yf1ovk617znaw66ylhvo7c6vn787yxn05w80zt4jo816ae2s24020wo2a9lrv42hmgu7k2hrvp6g2u56fqk3sxfies5423qrc5fnke34
67mx69g7pr4y2k82j9xi01arcrr01grhle81pgu6mo6mivcp06wmg1fw710ebug7527p0875yay4k0315xwk0a2vfx81h0uzx81m04cak26hhsek
2lvjmv82tkxry42v2j3t850egj9g6pm5uyc0kz7vh40yysj401skkn7024w7dew2z8omks33nil103necefs3phvzlw3vvxjpw5p418x86mw2k0w
6qq01tg0utnfax1cg3ypt1srrf8t35ha7tt3uuymal46im8d95o31kq17vr06ch0y52c6l15f662p1pq7jjd288xcql29867fx2qv9nmh34oxj89
38qhvxh3au6plp430ex9h50u6eel55hdjwt7bh7c4h7m52m6l09984p51dsr5xd1j2bcdh2cbhql13hoijqd5avwem15nfwmax7y3288d7yoevol
0p7tuqd1kjrhqp2biy37p2hfbert2ppmfbp3hl1rix522shdx6r7zn8t79ybpft7hm55ut85zn7it864cxed89o7njp1y4o03t20bo70130w1j7d
3kcsszt42de0zh4r131at6zc92ul7agtlql7ef33497mmcw197nrnl957t9bzop03spup90ett9ch2076xzh39ouda13brs9nt5ena9pt6wnx5eh
756rzcx7g5lunx7qjd70x88jhxnh0yq1muh4lxh4ct4m7l3wl4xly93156zncn169l19bd6o68sm175gmnhp7eo5gi17r6wold06j94bl0abb3mx
22g1d7t2mjx1tt4wggw4l60dj72x64pgbrl75w1nw57zw3d0p1ts64w529o5nvl3a96u113apyzy93aruvs1549zf6l58l9dzt5au6ig56vg6bhx
7yqw5yh83b85vt00s75t217epdsi1qxk76i2eut1sm2kzhwj63eesjzi5dhezzm5mqajea68xv88m7h5ll6y7p8nwem7py9ure0zguriu1dcojiy
21248ue34zz8la3vlam2m4z28zha628oqn276v58bi79uyw2218vzroa5nq4n2i5nr7hoi63jh9ji6il4f2a6le5cb26uq4qn61xc28i23ebilue
3p19zr64jsobeq4rw6n365l0d1z662ovk1m81k5e4e08jxt8y1a29v1m1bn5oq61vkdpem2zk6ec239nr25m3k39z923v1ed9u5gbfqfi5h51wga
6ggdbja6r9jwbm87era461heaa2m3h3n0n23rrl0xa5304tci5baug4u5gypeam6ny5h9m1dlq1ta6iwdoey1cba6ba1oyui72238onu60erzznn
306o9yv0f99xuv6db35kj401covf6g05ee7115i6av41pgjy30gfk05b6kbfztb7o3x08814hpu4w7q4318o3xjg4fs6jepou00in9tq861jdzwx
3tjww815m3dcat82v486p5irkami7icr9zm440td9s0stefld
`;

/** Each figure's lines: runs of stars, two digits a star, its place in STARS. */
export const FIGURES: Record<string, string> = {
  Andromeda: "1i691j1p 1jcaq7",
  Aquarius: "b64e4kcg9jf2 9jsr 4ejq 4kh6afi0iidv affa6b9r",
  Aquila: "a60b39 0b6w7h eq4r6wcm63",
  Ara: "3y3x6i92ax5gfh3y",
  Aries: "co2w1d93",
  Auriga: "05152y0r335q5105",
  Boötes: "02297m7u538o02 0231 02b5",
  Cancer: "eusgdkiy dk89",
  "Canes Venatici": "4aif",
  "Canis Major": "1b004z112g 110m4y 00lrg4fqlr",
  "Canis Minor": "0749",
  Capricornus: "8r55gmghp4az419xjhfu8r",
  Carina: "010s6d3c6g711u137l01",
  Cassiopeia: "221z1r306s",
  Centaurus: "030a232n7o771h 773f 2n275i 231sd22rcy 2re05c",
  Cepheus: "2h615x7zfl732h 617z 2h79hn",
  Cetus: "7n2lslj3ju7nfot2ag8x7k8i1f7rag",
  Columba: "cc2x5elqc3 5edp",
  "Coma Berenices": "kii3ld",
  "Corona Australis": "sorgg2gai8st",
  "Corona Borealis": "gt9k1vbhrygusz",
  Corvus: "2s4j2z502s 50ep",
  Crater: "fso5fd8kfs 8ksssj fdsmt1",
  Crux: "0c0o 0i3l",
  Cygnus: "0j1ycw54 bdap431y2j5w",
  Delphinus: "ex9eayjand9e",
  Dorado: "iw6falkv",
  Draco: "blc59m6eek3b5o8gc058ad203msvad",
  Eridanus: "3iegdcez4ln782a7sqcso9fp9yivhqscsaoxbfdw8dh5rbiu47g3ic8j9t08",
  Gemini: "8ymob2fc8m 0nmo56446h 56gk 0gfc7yeh17 7y8q6u",
  Grus: "4womspe31m7wgb 0ue3 1mcrjj",
  Hercules: "d63p7q5ld6 3p3jah 3j3k5hd6 5hmq7d9zby 5lcfbn 7qhhd5i6s8",
  Hydra: "5a6ygrntjz5acucx1cg695bo5bsw8ajn4p65",
  Hydrus: "42fngc683q",
  Lacerta: "n5aqr1l6r0q5gw",
  Leo: "4ncp7g1e7p0l6q1q2o1e 2o6q",
  Lepus: "6c5t3o8uam8e2q6c 2q3o 8ea2 6clp 6cjl",
  Libra: "663g2ud4919l 3gd4",
  Lupus: "26325y3n7c 3n6x7826",
  Lyra: "04l3hx6785l3",
  Musca: "9dfe355296bx35",
  Ophiuchus: "1n3hak2e2m5z3abm5u1n 2e6a ak6n",
  Orion: "090q210t0v09700q 0v1k0621 0q5s fbsdl85s9oa1ob 09gensmwm8 nsse",
  Pegasus: "2k2f1i3t2k 2khi7a872a 2f4hji 2f81e4b0gv",
  Perseus: "ar4f0y4x4ce53wbs 0yb71o6k",
  Phoenix: "2ccnlkdh6j2c 6j75dadh",
  Pisces: "a0syp6gojba0 goeyngj2sunpbjit98sfshsnpm",
  "Piscis Austrinus": "0hhbt0lipijro8hj0h",
  Puppis: "1t3u6r375m4i641t",
  Sagitta: "809qmf 9qmg",
  Sagittarius: "4o380z4o 383s5p38 0z2t5p1g6o2t",
  Scorpius: "2p244bcl 244d0f3r254v9b6m144q2b0p36",
  Scutum: "c9hvsksic9",
  Serpens: "8ba42vbc9hc7fx9h 8cih60sb",
  Taurus: "4m0d749fat880r 9f76ab94",
  Triangulum: "7b4ses7b",
  "Triangulum Australe": "163v4516",
  Tucana: "46eblji1p8pu46",
  "Ursa Major": "121x0x6l10282d6l",
  "Ursa Minor": "1alfhmjo1l4usxjo",
  Vela: "0w182i8434bwc4901w0w",
  Virgo: "8vcv3d7240 3d0e6z72 6zi5ac 0eh7fick",
};

/** A star's place in STARS, the side of it where its name sits best, and the name. */
export const NAMES: [star: number, side: "left" | "right" | "above" | "below", name: string][] = [
  [0, "left", "Sirius"],
  [1, "right", "Canopus"],
  [2, "right", "Arcturus"],
  [3, "right", "Rigil Kentaurus"],
  [4, "right", "Vega"],
  [5, "left", "Capella"],
  [6, "right", "Rigel"],
  [7, "left", "Procyon"],
  [8, "right", "Achernar"],
  [9, "left", "Betelgeuse"],
  [10, "right", "Hadar"],
  [11, "right", "Altair"],
  [12, "right", "Acrux"],
  [13, "right", "Aldebaran"],
  [14, "right", "Spica"],
  [15, "right", "Antares"],
  [16, "left", "Pollux"],
  [17, "right", "Fomalhaut"],
  [18, "right", "Mimosa"],
  [19, "right", "Deneb"],
  [21, "right", "Regulus"],
  [22, "right", "Adhara"],
  [23, "left", "Castor"],
  [24, "right", "Gacrux"],
  [25, "right", "Shaula"],
  [26, "right", "Bellatrix"],
  [27, "right", "Elnath"],
  [28, "right", "Miaplacidus"],
  [30, "right", "Alnair"],
  [34, "right", "Mirfak"],
  [36, "left", "Dubhe"],
  [38, "right", "Alkaid"],
  [39, "right", "Avior"],
  [42, "right", "Atria"],
  [45, "right", "Peacock"],
  [46, "right", "Polaris"],
  [48, "right", "Alphard"],
  [49, "right", "Hamal"],
  [51, "right", "Diphda"],
  [52, "right", "Nunki"],
  [53, "right", "Menkent"],
  [54, "right", "Alpheratz"],
  [55, "right", "Mirach"],
  [57, "right", "Kochab"],
  [59, "right", "Rasalhague"],
  [60, "right", "Algol"],
  [61, "right", "Almach"],
  [62, "right", "Denebola"],
  [65, "right", "Naos"],
  [67, "right", "Alphecca"],
  [68, "right", "Suhail"],
  [69, "right", "Mizar"],
  [71, "right", "Schedar"],
  [72, "right", "Eltanin"],
  [82, "right", "Enif"],
  [84, "right", "Ankaa"],
  [87, "right", "Scheat"],
  [89, "right", "Alderamin"],
  [92, "right", "Markab"],
  [93, "right", "Menkar"],
  [143, "right", "Pleiades"],
  [144, "right", "Vindemiatrix"],
  [154, "right", "Cor Caroli"],
  [184, "right", "Albireo"],
  [346, "right", "Thuban"],
];
