#!/usr/bin/env python3
"""Write src/scope/sky/bright.data.ts: the stars anyone can see and the figures they make.

Usage, from crates/finder/web (needs numpy; --sheet needs Pillow too):
    python3 scripts/make-bright.py [--sheet figures.png] [--table hipparcos.npz]

Places and brightness come from the Hipparcos table inside cedar-solve's star database. The
figures are written by hand below. Each star in them is given twice over, by its Hipparcos
number and by where a chart shows it, so a slip in either stops the script instead of
drawing a wrong line. Names must match the console's own list for the same reason. After
changing a figure, look at it: --sheet draws them all.
"""

from __future__ import annotations

import argparse
import re
import unicodedata
from pathlib import Path

import numpy as np

WEB = Path(__file__).resolve().parents[1]
TABLE = WEB.parents[2] / "reference-solutions/cedar-solve/tetra3/data/default_database.npz"
CONSOLE_NAMES = WEB.parent / "src/stars.rs"
OUT = WEB / "src/scope/sky/bright.data.ts"

FAINTEST = 4.6
NEAR_DEG = 0.1  # how far a star may lie from where the figure says it is
LONGEST_DEG = 30.0  # a longer line joins two stars that are not in one figure
DIGITS = "0123456789abcdefghijklmnopqrstuvwxyz"

# Xi Ursae Majoris and xi Scorpii: close doubles whose motion Hipparcos could not settle, so
# the table leaves them out.
LEFT_OUT = {55203: (169.547, 31.531, 3.79), 78727: (241.090, -11.374, 4.16)}

# A figure's lines, then its stars: Bayer letter or Flamsteed number, Hipparcos number, and
# right ascension (hhmmt) with declination (ddmm) for the year 2000. Ursa Major is the Big
# Dipper alone: with the bear's head and legs joined to the bowl, the one shape everybody
# looks for was hard to pick out. Constellations that every chart draws its own way, most of
# them faint, have stars and no lines.
FIGURES = """
Andromeda: alf del bet gam, bet mu nu
  alf 677 00084+2905  del 3092 00393+3052  bet 5447 01097+3537  gam 9640 02039+4220  mu 4436 00568+3830
  nu 3881 00498+4105
Aquarius: eps bet alf gam zet eta, zet pi, bet iot, alf the lam phi psi1 98, lam tau2 del 88
  eps 102618 20477-0930  bet 106278 21316-0534  alf 109074 22058-0019  gam 110395 22217-0123  zet 110960 22288-0001
  eta 111497 22354-0007  pi 110672 22253+0123  iot 109139 22064-1352  the 110003 22168-0747  lam 112961 22526-0735
  phi 114724 23143-0603  psi1 114855 23159-0905  98 115438 23230-2006  tau2 112716 22496-1336  del 113136 22546-1549
  88 114341 23094-2110
Aquila: bet alf gam, alf del lam, eps zet del eta the
  bet 98036 19553+0624  alf 97649 19508+0852  gam 97278 19463+1037  del 95501 19255+0307  lam 93805 19062-0453
  eps 93244 18596+1504  zet 93747 19054+1352  eta 97804 19525+0100  the 99473 20113-0049
Ara: alf bet gam del eta zet eps alf
  alf 85792 17318-4953  bet 85258 17253-5532  gam 85267 17254-5623  del 85727 17311-6041  eta 82363 16498-5902
  zet 83081 16586-5559  eps 83153 16596-5310
Aries: gam bet alf 41
  gam 8832 01535+1918  bet 8903 01546+2048  alf 9884 02072+2328  41 13209 02500+2716
Auriga: alf bet the betTau iot eta eps alf
  alf 24608 05167+4600  bet 28360 05595+4457  the 28380 05597+3713  betTau 25428 05263+2836  iot 23015 04570+3310
  eta 23767 05065+4114  eps 23416 05020+4349
Boötes: alf eps del bet gam rho alf, alf eta, alf zet
  alf 69673 14157+1911  eps 72105 14450+2704  del 74666 15155+3319  bet 73555 15019+4023  gam 71075 14321+3818
  rho 71053 14318+3022  eta 67927 13547+1824  zet 71795 14411+1344
Cancer: iot gam del alf, del bet
  iot 43103 08467+2846  gam 42806 08433+2128  del 42911 08447+1809  alf 44066 08585+1151  bet 40526 08165+0911
Canes Venatici: alf2 bet
  alf2 63125 12560+3819  bet 61317 12337+4121
Canis Major: bet alf omi2 del eta, del eps zet, alf iot gam the iot
  bet 30324 06227-1757  alf 32349 06451-1643  omi2 33977 07030-2350  del 34444 07084-2624  eta 35904 07241-2918
  eps 33579 06586-2858  zet 30122 06203-3004  iot 33347 06561-1703  gam 34045 07038-1538  the 33160 06542-1202
Canis Minor: alf bet
  alf 37279 07393+0514  bet 36188 07272+0817
Capricornus: alf2 bet psi ome 24 zet del gam iot the alf2
  alf2 100064 20181-1233  bet 100345 20210-1447  psi 102485 20461-2516  ome 102978 20518-2655  24 104234 21071-2500
  zet 105881 21267-2225  del 107556 21470-1608  gam 106985 21401-1640  iot 105515 21222-1650  the 104139 21059-1714
Carina: alf bet ome the p q iot eps chi alf
  alf 30438 06240-5242  bet 45238 09132-6943  ome 50099 10137-7002  the 52419 10430-6424  p 51576 10320-6141
  q 50371 10171-6120  iot 45556 09171-5917  eps 41037 08225-5931  chi 38827 07568-5259
Cassiopeia: bet alf gam del eps
  bet 746 00092+5909  alf 3179 00405+5632  gam 4427 00567+6043  del 6686 01258+6014  eps 8886 01544+6340
Centaurus: alf bet eps zet mu nu the, nu iot, zet eta kap, eps gam sig del pi, del rho lam
  alf 71683 14396-6050  bet 68702 14038-6022  eps 66657 13399-5328  zet 68002 13555-4717  mu 67472 13496-4228
  nu 67464 13495-4141  the 68933 14067-3622  iot 65109 13206-3643  eta 71352 14355-4209  kap 73334 14592-4206
  gam 61932 12415-4858  sig 60823 12280-5014  del 59196 12084-5043  pi 55425 11210-5429  rho 59449 12117-5222
  lam 56561 11358-6301
Cepheus: alf bet gam iot del zet alf, bet iot, alf eta the
  alf 105199 21186+6235  bet 106032 21287+7034  gam 116727 23393+7738  iot 112724 22497+6612  del 110991 22292+5825
  zet 109492 22109+5812  eta 102422 20453+6150  the 101093 20296+6300
Cetus: gam alf lam mu xi2 gam del omi zet the eta iot bet tau zet
  alf 14135 03023+0405  gam 12706 02433+0314  lam 13954 02597+0854  mu 12828 02449+1007  xi2 11484 02282+0828
  del 12387 02395+0020  omi 10826 02193-0259  zet 8645 01515-1020  the 6537 01240-0811  eta 5364 01086-1011
  iot 1562 00194-0849  bet 3419 00436-1759  tau 8102 01441-1556
Columba: eps alf bet gam del, bet eta
  eps 25859 05312-3528  alf 26634 05396-3404  bet 27628 05510-3546  gam 28199 05575-3517  del 30277 06221-3326
  eta 28328 05591-4249
Coma Berenices: alf bet gam
  alf 64241 13100+1732  bet 64394 13119+2753  gam 60742 12269+2816
Corona Australis: zet del bet alf gam eps
  zet 93542 19031-4206  del 94005 19083-4030  bet 94160 19100-3920  alf 94114 19095-3754  gam 93825 19064-3704
  eps 93174 18587-3706
Corona Borealis: the bet alf gam del eps iot
  the 76127 15329+3122  bet 75695 15278+2906  alf 76267 15347+2643  gam 76952 15427+2618  del 77512 15496+2604
  eps 78159 15576+2653  iot 78493 16014+2951
Corvus: gam del bet eps gam, eps alf
  gam 59803 12158-1733  del 60965 12299-1631  bet 61359 12344-2324  eps 59316 12101-2237  alf 59199 12084-2444
Crater: alf bet gam del alf, del eps the, gam zet eta
  alf 53740 10598-1818  bet 54682 11117-2250  gam 55705 11249-1741  del 55282 11193-1447  eps 55687 11246-1052
  the 56633 11367-0948  zet 57283 11448-1821  eta 58188 11560-1709
Crux: alf gam, bet del
  alf 60718 12266-6306  gam 61084 12312-5707  bet 62434 12477-5941  del 59747 12151-5845
Cygnus: alf gam eta bet, kap iot del gam eps zet
  alf 102098 20414+4517  gam 100453 20222+4015  eta 98110 19563+3505  bet 95947 19307+2758  kap 94779 19171+5322
  iot 95853 19297+5144  del 97165 19450+4508  eps 102488 20462+3358  zet 104732 21129+3014
Delphinus: eps bet alf gam2 del bet
  eps 101421 20332+1118  bet 101769 20375+1436  alf 101958 20396+1555  gam2 102532 20467+1607  del 102281 20435+1504
Dorado: gam alf bet del
  gam 19893 04160-5129  alf 21281 04340-5503  bet 26069 05336-6229  del 27100 05448-6544
Draco: lam kap alf iot the eta zet chi eps del xi gam bet nu2 xi
  lam 56211 11314+6920  kap 61281 12335+6947  alf 68756 14044+6423  iot 75458 15249+5858  the 78527 16019+5834
  eta 80331 16240+6131  zet 83895 17088+6543  chi 89937 18211+7244  eps 97433 19482+7016  del 94376 19126+6740
  xi 87585 17535+5652  gam 87833 17566+5129  bet 85670 17304+5218  nu2 85829 17323+5511
Eridanus: bet mu nu omi1 gam pi del eps zet eta tau1 tau3 tau4 tau5 tau6 tau8 tau9 ups1 ups2 43 41 g y e the1 iot kap phi chi alf
  bet 23875 05079-0505  mu 22109 04455-0315  nu 21444 04363-0321  omi1 19587 04119-0650  gam 18543 03580-1331
  pi 17593 03461-1206  del 17378 03432-0946  eps 16537 03329-0928  zet 15197 03158-0849  eta 13701 02564-0854
  tau1 12843 02451-1834  tau3 14146 03024-2337  tau4 15474 03195-2145  tau5 16611 03338-2138  tau6 17651 03468-2315
  tau8 18216 03537-2437  tau9 18673 03599-2401  ups1 21248 04335-2946  ups2 21393 04356-3034  43 20535 04240-3401
  41 20042 04179-3348  g 17874 03495-3612  y 16870 03371-4016  e 15510 03199-4304  the1 13847 02583-4018
  iot 12486 02407-3951  kap 11407 02270-4742  phi 10602 02165-5131  chi 9007 01560-5137  alf 7588 01377-5714
Gemini: the tau iot ups kap, alf tau eps mu eta, eps nu, bet ups del zet gam, del lam xi
  the 33018 06528+3358  tau 34693 07111+3015  iot 36046 07257+2748  ups 36962 07359+2654  kap 37740 07444+2424
  alf 36850 07346+3153  eps 32246 06439+2508  mu 30343 06230+2231  eta 29655 06149+2230  nu 30883 06290+2013
  bet 37826 07453+2802  del 35550 07201+2159  zet 34088 07041+2034  gam 31681 06377+1624  lam 35350 07181+1632
  xi 32362 06453+1254
Grus: gam lam mu1 del1 bet eps zet, alf del1, bet iot the
  gam 108085 21539-3722  lam 109111 22061-3933  mu1 109908 22156-4121  del1 110997 22293-4330  bet 112122 22427-4653
  eps 112623 22486-5119  zet 113638 23009-5245  alf 109268 22082-4658  iot 114421 23104-4515  the 114131 23069-4331
Hercules: eps zet eta pi eps, zet bet gam, bet alf del eps, del lam mu xi omi, pi the iot, eta sig tau phi chi
  eps 83207 17003+3056  zet 81693 16413+3136  eta 81833 16429+3855  pi 84380 17150+3649  bet 80816 16302+2129
  gam 80170 16219+1909  alf 84345 17146+1423  del 84379 17150+2450  lam 85693 17307+2607  mu 86974 17465+2743
  xi 87933 17578+2915  omi 88794 18075+2846  the 87808 17563+3715  iot 86414 17395+4600  sig 81126 16341+4226
  tau 79992 16197+4619  phi 79101 16088+4456  chi 77760 15527+4227
Hydra: zet eps del sig eta zet the iot alf ups1 lam mu nu chi1 xi bet gam pi
  zet 43813 08554+0557  eps 43109 08468+0625  del 42313 08377+0542  sig 42402 08388+0320  eta 42799 08432+0324
  the 45336 09144+0219  iot 47431 09399-0109  alf 46390 09276-0840  ups1 48356 09515-1451  lam 49841 10106-1221
  mu 51069 10261-1650  nu 52943 10496-1612  chi1 54204 11053-2718  xi 56343 11330-3151  bet 57936 11529-3355
  gam 64962 13189-2310  pi 68895 14064-2641
Hydrus: alf del eps gam bet
  alf 9236 01588-6134  del 11001 02217-6840  eps 12394 02396-6816  gam 17678 03472-7414  bet 2021 00257-7715
Lacerta: bet alf 4 5 2 6 1
  bet 110538 22236+5214  alf 111169 22313+5017  4 110609 22245+4929  5 111022 22295+4742  2 110351 22210+4632
  6 111104 22305+4307  1 109937 22160+3745
Leo: eps mu zet gam1 eta alf the bet del gam1, del the
  eps 47908 09459+2346  mu 48455 09528+2600  zet 50335 10167+2325  gam1 50583 10200+1950  eta 49583 10073+1646
  alf 49669 10084+1158  the 54879 11142+1526  bet 57632 11491+1434  del 54872 11141+2031
Lepus: mu eps bet gam del zet alf mu, alf bet, zet eta, mu kap, mu lam
  alf 25985 05327-1749  bet 25606 05282-2046  gam 27072 05445-2227  del 27654 05513-2053  zet 27288 05470-1449
  eta 28103 05564-1410  mu 24305 05129-1612  eps 23685 05055-2222  kap 24327 05132-1256  lam 24845 05196-1311
Libra: sig alf2 bet gam ups tau, alf2 gam
  alf2 72622 14509-1603  bet 74785 15170-0923  gam 76333 15355-1447  sig 73714 15041-2517  ups 76470 15370-2808
  tau 76600 15387-2947
Lupus: alf bet del gam eta, gam eps zet alf
  alf 71860 14419-4723  bet 73273 14585-4308  del 75141 15214-4039  gam 76297 15351-4110  eta 78384 16001-3824
  eps 75264 15227-4441  zet 74395 15123-5206
Lyra: alf zet1 del2 gam bet zet1
  alf 91262 18369+3847  zet1 91971 18448+3736  del2 92791 18545+3654  gam 93194 18589+3241  bet 92420 18501+3322
Musca: lam eps alf bet del gam alf
  lam 57363 11456-6644  eps 59929 12176-6758  alf 61585 12372-6908  bet 62322 12463-6806  del 63613 13023-7133
  gam 61199 12325-7208
Ophiuchus: alf bet gam eta zet eps del lam kap alf, eta the, gam nu
  alf 86032 17349+1234  bet 86742 17435+0434  gam 87108 17479+0242  eta 84012 17104-1543  zet 81377 16372-1034
  eps 79882 16183-0442  del 79593 16143-0342  lam 80883 16309+0159  kap 83000 16577+0923  the 84970 17220-2500
  nu 88048 17590-0946
Orion: alf gam del eps zet alf lam gam, zet kap bet del, gam pi3, omi2 pi1 pi2 pi3 pi4 pi5 pi6, alf mu xi nu chi1, xi chi2
  alf 27989 05552+0724  gam 25336 05251+0621  del 25930 05320-0018  eps 26311 05362-0112  zet 26727 05408-0157
  lam 26207 05351+0956  kap 27366 05478-0940  bet 24436 05145-0812  pi3 22449 04498+0658  pi1 22845 04549+1009
  pi2 22509 04506+0854  pi4 22549 04512+0536  pi5 22797 04543+0226  pi6 23123 04585+0143  omi2 22957 04564+1331
  mu 28614 06024+0939  xi 29426 06119+1413  nu 29038 06076+1446  chi1 27913 05544+2017  chi2 28716 06039+2008
Pegasus: alf bet alfAnd gam alf, alf xi zet the eps, bet eta pi2, bet mu lam iot kap
  alf 113963 23048+1512  bet 113881 23038+2805  alfAnd 677 00084+2905  gam 1067 00132+1511  xi 112447 22467+1210
  zet 112029 22415+1050  the 109427 22102+0612  eps 107315 21442+0953  eta 112158 22430+3013  pi2 109410 22100+3311
  mu 112748 22500+2436  lam 112440 22465+2334  iot 109176 22070+2521  kap 107354 21446+2539
Perseus: eta gam alf del eps xi zet omi, alf kap bet rho
  eta 13268 02507+5554  gam 14328 03048+5330  alf 15863 03243+4952  del 17358 03429+4747  eps 18532 03579+4001
  xi 18614 03590+3547  zet 18246 03541+3153  omi 17448 03443+3217  kap 14668 03095+4451  bet 14576 03082+4057
  rho 14354 03052+3850
Phoenix: alf eps eta zet bet alf, bet gam del zet
  alf 2081 00263-4218  eps 765 00094-4545  eta 3405 00434-5728  zet 5348 01084-5515  bet 5165 01061-4643
  gam 6867 01284-4319  del 7083 01313-4904
Pisces: gam kap lam iot the gam, iot ome del eps mu nu alf omi eta chi phi ups tau
  gam 114971 23172+0317  kap 115738 23269+0115  lam 116928 23420+0147  iot 116771 23399+0538  the 115830 23280+0623
  ome 118268 23593+0652  del 3786 00487+0735  eps 4906 01029+0753  mu 7007 01302+0609  nu 7884 01414+0529
  alf 9487 02020+0246  omi 8198 01454+0909  eta 7097 01315+1521  chi 5571 01114+2102  phi 5742 01137+2435
  ups 6193 01195+2716  tau 5586 01117+3005
Piscis Austrinus: alf eps the iot mu bet gam del alf
  alf 113368 22577-2937  eps 111954 22407-2703  the 107608 21477-3054  iot 107380 21449-3302  mu 109285 22084-3259
  bet 111188 22315-3221  gam 112948 22525-3253  del 113246 22559-3232
Puppis: zet rho xi pi nu tau sig zet
  zet 39429 08036-4000  rho 39757 08075-2418  xi 38170 07493-2452  pi 35264 07171-3706  nu 31685 06378-4312
  tau 32768 06499-5037  sig 36377 07292-4318
Sagitta: gam del alf, del bet
  gam 98337 19588+1930  del 97365 19474+1832  alf 96757 19401+1801  bet 96837 19410+1729
Sagittarius: gam2 del eps gam2, del lam phi del, eps zet phi sig tau zet
  gam2 88635 18058-3025  del 89931 18210-2950  eps 90185 18242-3423  lam 90496 18280-2525  phi 92041 18457-2659
  zet 93506 19026-2953  sig 92855 18553-2618  tau 93864 19069-2740
Scorpius: bet1 del pi rho, del sig alf tau eps mu1 zet2 eta the iot1 kap lam ups
  bet1 78820 16054-1948  del 78401 16003-2237  pi 78265 15589-2607  rho 78104 15569-2913  sig 80112 16212-2536
  alf 80763 16294-2626  tau 81266 16359-2813  eps 82396 16502-3418  mu1 82514 16519-3803  zet2 82729 16546-4222
  eta 84143 17122-4314  the 86228 17373-4300  iot1 87073 17476-4008  kap 86670 17425-3902  lam 85927 17336-3706
  ups 85696 17308-3718
Scutum: alf bet del gam alf
  alf 91117 18352-0815  bet 92175 18472-0445  del 91726 18423-0903  gam 90595 18292-1434
Serpens: mu eps alf del bet gam kap bet, xi omi eta the1
  mu 77516 15496-0326  eps 77622 15508+0429  alf 77070 15443+0626  del 76276 15348+1032  bet 77233 15462+1525
  gam 78072 15565+1540  kap 77450 15487+1808  xi 86263 17376-1524  omi 86565 17414-1253  eta 89962 18213-0254
  the1 92946 18562+0412
Taurus: zet alf the2 gam del1 eps bet, gam lam xi omi
  zet 26451 05376+2109  alf 21421 04359+1631  the2 20894 04287+1552  gam 20205 04198+1538  del1 20455 04229+1733
  eps 20889 04286+1911  bet 25428 05263+2836  lam 18724 04007+1229  xi 16083 03272+0944  omi 15900 03248+0902
Triangulum: alf bet gam alf
  alf 8796 01531+2935  bet 10064 02095+3459  gam 10670 02173+3351
Triangulum Australe: alf bet gam alf
  alf 82273 16487-6902  bet 77952 15551-6326  gam 74946 15189-6841
Tucana: alf gam bet zet eps del alf
  alf 110130 22185-6016  gam 114996 23174-5814  bet 2484 00315-6257  zet 1599 00201-6452  eps 118322 23599-6535
  del 110838 22273-6458
Ursa Major: eta zet eps del alf bet gam del
  eta 67301 13475+4919  zet 65378 13239+5456  eps 62956 12540+5558  del 59774 12154+5702  alf 54061 11037+6145
  bet 53910 11018+5623  gam 58001 11538+5342
Ursa Minor: alf del eps zet bet gam eta zet
  alf 11767 02318+8916  del 85822 17322+8635  eps 82080 16460+8202  zet 77055 15441+7748  bet 72607 14507+7409
  gam 75097 15207+7150  eta 79822 16175+7545
Vela: gam del kap phi mu p q psi lam gam
  gam 39953 08095-4720  del 42913 08447-5443  kap 45941 09221-5501  phi 48774 09569-5434  mu 52727 10468-4925
  p 51986 10373-4814  q 50191 10147-4207  psi 46651 09307-4028  lam 44816 09080-4326
Virgo: bet eta gam del eps, gam alf zet del, zet tau 109, alf kap iot mu
  bet 57757 11507+0146  eta 60129 12199-0040  gam 61941 12417-0127  del 63090 12556+0324  eps 63608 13022+1058
  alf 65474 13252-1110  zet 66249 13347-0036  tau 68520 14016+0133  109 72220 14462+0154  kap 69427 14129-1016
  iot 69701 14160-0600  mu 71957 14431-0539
"""


# The names people know, by the side of the star each sits best on.
NAMES = {
    "left": """
        Sirius 32349, Betelgeuse 27989, Capella 24608, Castor 36850, Pollux 37826, Procyon 37279, Dubhe 54061
    """,
    "right": """
        Achernar 7588, Acrux 60718, Adhara 33579, Albireo 95947, Aldebaran 21421, Alderamin 105199, Algol 14576,
        Alkaid 67301, Almach 9640, Alnair 109268, Alphard 46390, Alphecca 76267, Alpheratz 677, Altair 97649,
        Ankaa 2081, Antares 80763, Arcturus 69673, Atria 82273, Avior 41037, Bellatrix 25336, Canopus 30438,
        Cor Caroli 63125, Deneb 102098, Denebola 57632, Diphda 3419, Elnath 25428, Eltanin 87833, Enif 107315,
        Fomalhaut 113368, Gacrux 61084, Hadar 68702, Hamal 9884, Kochab 72607, Markab 113963, Menkar 14135,
        Menkent 68933, Miaplacidus 45238, Mimosa 62434, Mirach 5447, Mirfak 15863, Mizar 65378, Naos 39429, Nunki 92855,
        Peacock 100751, Pleiades 17702, Polaris 11767, Rasalhague 86032, Regulus 49669, Rigel 24436,
        Rigil Kentaurus 71683, Scheat 113881, Schedar 3179, Shaula 85927, Spica 65474, Suhail 44816, Thuban 68756,
        Vega 91262, Vindemiatrix 63608
    """,
}


def place(text: str) -> tuple[float, float]:
    """`05552+0724` as degrees of right ascension and declination."""
    m = re.fullmatch(r"(\d\d)(\d\d)(\d)([+-])(\d\d)(\d\d)", text)
    if m is None:
        raise SystemExit(f"{text}: not a place")
    ra = (int(m[1]) + (int(m[2]) + int(m[3]) / 10) / 60) * 15
    return ra, (int(m[5]) + int(m[6]) / 60) * (-1 if m[4] == "-" else 1)


def ball(ra: float, dec: float) -> np.ndarray:
    a, d = np.radians(ra), np.radians(dec)
    return np.array([np.cos(d) * np.cos(a), np.cos(d) * np.sin(a), np.sin(d)])


def apart(a: tuple[float, ...], b: tuple[float, ...]) -> float:
    """The angle between two places, in degrees."""
    return float(np.degrees(2 * np.arcsin(np.linalg.norm(ball(*a[:2]) - ball(*b[:2])) / 2)))


def read_table(path: Path) -> dict[int, tuple[float, float, float]]:
    """Every star by its Hipparcos number: right ascension, declination, magnitude."""
    with np.load(path) as table:
        rows, numbers = table["star_table"].astype(float), table["star_catalog_IDs"]
    stars = {int(n): (*np.degrees(r[:2]), r[5]) for n, r in zip(numbers, rows)}
    return stars | LEFT_OUT


def read_figures(stars: dict[int, tuple[float, float, float]]) -> dict[str, list[list[int]]]:
    """Each figure's lines as runs of Hipparcos numbers, every star checked against the table."""
    figures, worst, longest = {}, (0.0, ""), (0.0, "")
    for block in re.split(r"\n(?=\S)", FIGURES.strip()):
        head, *rows = block.split("\n")
        name, lines = head.split(": ")
        words = " ".join(rows).split()
        numbers = {}
        for letter, number, where in zip(words[::3], words[1::3], words[2::3], strict=True):
            star = stars.get(int(number))
            if star is None:
                raise SystemExit(f"{name}, {letter}: Hipparcos {number} is not in the table")
            off = apart(place(where), star)
            if off > NEAR_DEG:
                raise SystemExit(f"{name}, {letter}: Hipparcos {number} is {off:.2f} degrees from {where}")
            worst = max(worst, (off, f"{name}, {letter}"))
            numbers[letter] = int(number)
        runs = [line.split() for line in lines.split(", ")]
        if {letter for run in runs for letter in run} != set(numbers):
            raise SystemExit(f"{name}: its lines and its stars do not match")
        for a, b in (pair for run in runs for pair in zip(run, run[1:])):
            length = apart(stars[numbers[a]], stars[numbers[b]])
            if length > LONGEST_DEG:
                raise SystemExit(f"{name}: the line from {a} to {b} is {length:.0f} degrees long")
            longest = max(longest, (length, f"{name}, {a} to {b}"))
        figures[name] = [[numbers[letter] for letter in run] for run in runs]
    print(f"{len(figures)} figures; farthest from its place: {worst[1]}, {worst[0]:.3f} degrees")
    print(f"longest line: {longest[1]}, {longest[0]:.1f} degrees")
    return figures


def read_names(stars: dict[int, tuple[float, float, float]]) -> list[tuple[int, str, str]]:
    """Each named star's Hipparcos number, side and name, brightest first."""
    rows = re.findall(r'\((\d+), "([^"]+)"', CONSOLE_NAMES.read_text(encoding="utf-8"))
    console = {int(number): name for number, name in rows}
    console[17702] = "Pleiades"  # Alcyone, its brightest, stands in for the cluster
    names = []
    for side, text in NAMES.items():
        for name, digits in re.findall(r"(\w[^,]*?) (\d+)", text):
            number = int(digits)
            if console.get(number) != name:
                raise SystemExit(f"{name}: Hipparcos {number} is {console.get(number)} to the console")
            names.append((number, side, name))
    return sorted(names, key=lambda row: (stars[row[0]][2], row[0]))


def base36(value: int, width: int) -> str:
    text = ""
    for _ in range(width):
        value, digit = divmod(value, 36)
        text = DIGITS[digit] + text
    if value:
        raise SystemExit("a number does not fit its place in the packed table")
    return text


def pack(star: tuple[float, float, float]) -> str:
    ra, dec, mag = star
    return base36(round(ra * 50) % 18000 * 1_000_000 + round((dec + 90) * 50) * 100 + round((mag + 2) * 10), 7)


def write(stars: dict, kept: list[int], figures: dict[str, list[list[int]]], names: list[tuple[int, str, str]]) -> None:
    index = {number: i for i, number in enumerate(kept)}
    packed = [pack(stars[number]) for number in kept]
    table = "\n".join("".join(packed[i : i + 16]) for i in range(0, len(packed), 16))
    lines = ""
    for name, runs in figures.items():
        key = name if name.isalpha() else f'"{name}"'  # as prettier wants it
        lines += f'  {key}: "{" ".join("".join(base36(index[n], 2) for n in run) for run in runs)}",\n'
    named = "".join(f'  [{index[number]}, "{side}", "{name}"],\n' for number, side, name in names)
    OUT.write_text(
        f"""// The stars anyone can see without a telescope, the figures they make and the names people
// know. Written by scripts/make-bright.py from the Hipparcos catalogue (ESA, 1997): change
// it there, not here. Numbers are in base 36 to keep the page small.

/**
 * Every star to magnitude {FAINTEST}, and the fainter ones a figure needs, brightest first. Seven
 * digits a star: right ascension, then declination from the south pole, both for the year
 * 2000 in steps of 0.02°, then tenths of a magnitude above -2, as RRRRRDDDDMM.
 */
export const STARS = `
{table}
`;

/** Each figure's lines: runs of stars, two digits a star, its place in STARS. */
export const FIGURES: Record<string, string> = {{
{lines}}};

/** A star's place in STARS, the side of it where its name sits best, and the name. */
export const NAMES: [star: number, side: "left" | "right" | "above" | "below", name: string][] = [
{named}];
""",
        encoding="utf-8",
    )
    print(f"{len(kept)} stars, {len(names)} names, {OUT.stat().st_size} bytes")


def draw_sheet(path: Path, stars: dict, kept: list[int], figures: dict[str, list[list[int]]]) -> None:
    """Every figure on its own, north up and east to the left, as a chart shows it."""
    from PIL import Image, ImageDraw, ImageFont

    side, across = 330, 8
    letters = {
        (block.split(":")[0], int(number)): letter
        for block in re.split(r"\n(?=\S)", FIGURES.strip())
        for letter, number in re.findall(r"(\S+) (\d+) \d{5}[+-]\d{4}", block)
    }
    sheet = Image.new("RGB", (side * across, side * -(-len(figures) // across)), "black")
    draw = ImageDraw.Draw(sheet)
    big, small = ImageFont.load_default(15), ImageFont.load_default(10)
    for cell, (name, runs) in enumerate(figures.items()):
        left, top = cell % across * side, cell // across * side
        used = {n for run in runs for n in run}
        middle = sum(ball(*stars[n][:2]) for n in used)
        middle /= np.linalg.norm(middle)
        east = np.cross([0, 0, 1], middle)
        east /= np.linalg.norm(east)
        north = np.cross(middle, east)

        def flat(n: int) -> np.ndarray:
            v = ball(*stars[n][:2])
            return np.array([-v @ east, -v @ north]) / (1 + v @ middle)

        points = np.array([flat(n) for n in used])
        low, high = points.min(0), points.max(0)
        zoom = min((side - 70) / max(high - low), 2500)
        at = lambda n: tuple((flat(n) - (low + high) / 2) * zoom + (left + side / 2, top + side / 2 + 8))
        box = (left + 3, top + 3, left + side - 3, top + side - 3)
        for run in runs:
            draw.line([at(n) for n in run], fill=(120, 120, 120), width=1)
        for n in sorted(kept, key=used.__contains__):  # its own stars last, or Alpha Centauri B hides A
            if ball(*stars[n][:2]) @ middle < 0.5:
                continue
            x, y = at(n)
            r = max(0.8, 4.4 - 0.75 * stars[n][2])
            if box[0] < x - r and x + r < box[2] and box[1] < y - r and y + r < box[3]:
                draw.ellipse((x - r, y - r, x + r, y + r), fill="white" if n in used else (110, 130, 170))
                if n in used:
                    draw.text((x + 5, y + 2), letters[name, n], fill=(255, 200, 60), font=small)
        draw.rectangle(box, outline=(50, 50, 50))
        plain = unicodedata.normalize("NFD", name).encode("ascii", "ignore").decode()  # the font has no ö
        draw.text((left + 10, top + 7), plain, fill="white", font=big)
    sheet.save(path)


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--table", type=Path, default=TABLE)
    parser.add_argument("--sheet", type=Path, help="also draw every figure to this picture")
    args = parser.parse_args()
    stars = read_table(args.table)
    figures = read_figures(stars)
    needed = {n for runs in figures.values() for run in runs for n in run}
    bright = {n for n, star in stars.items() if star[2] <= FAINTEST}
    kept = sorted(bright | needed, key=lambda n: (stars[n][2], n))
    print("fainter stars a figure needs:", ", ".join(f"{n} ({stars[n][2]:.1f})" for n in sorted(needed - bright)))
    write(stars, kept, figures, read_names(stars))
    if args.sheet:
        draw_sheet(args.sheet, stars, kept, figures)


if __name__ == "__main__":
    main()
