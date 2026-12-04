# (file, ten_goc) -> (ten_chuan, he, view, loai, ghi_chu, tin_cay)
# view: E = mat dung/mat cat, P = mat bang
# tin_cay: ok = chac chan, ? = doan theo hinh dang, can anh/chi xac nhan
R, N, S, F = "RINGLOCK", "GIAO_NEM", "CAY_CHONG", "COPPHA"
CAT = [
 # ---------- RINGLOCK : cot dung (mat dung) ----------
 ("ring","RL 1M",            "RL_E_POST_1000",   R,"E","Cot dung","cao 1000 (+75)","ok"),
 ("ring","RL 1.5M",          "RL_E_POST_1500",   R,"E","Cot dung","cao 1500 (+75)","ok"),
 ("ring","RL 2M",            "RL_E_POST_2000",   R,"E","Cot dung","cao 2000 (+75)","ok"),
 ("ring","GIAN GIAO 2.5",    "RL_E_POST_2500",   R,"E","Cot dung","cao 2500 (+75)","ok"),
 ("ring","RL KHUNG DUNG",    "RL_E_POST_KHUNG",  R,"E","Cot dung","cot 2575 ve don gian, rong 120; chua ro dung o dau","?"),
 # ---------- RINGLOCK : ngang / cheo mat dung ----------
 ("ring","GIANG NGANG RL 1.2","RL_E_LEDGER_1200",R,"E","Giang ngang","","ok"),
 ("ring","GIANG RL 900",     "RL_E_LEDGER_0900", R,"E","Giang ngang","","ok"),
 ("ring","GIANG NGANG RL 600","RL_E_LEDGER_0600",R,"E","Giang ngang","","ok"),
 ("ring","CHEO RL 900",      "RL_E_BRACE_900",   R,"E","Giang cheo","","ok"),
 ("ring","CHEO RL 600",      "RL_E_BRACE_600",   R,"E","Giang cheo","","ok"),
 # ---------- RINGLOCK : jack ----------
 ("ring","kich chan",        "RL_E_BASEJACK_A",  R,"E","Jack chan","co cot ren + nut, cao 500","?"),
 ("ring","KICH NGUOC",       "RL_E_BASEJACK_B",  R,"E","Jack chan","co de, khong co nut, cao 500","?"),
 ("ring","kich nguoc11",     "RL_E_HEADJACK_A",  R,"E","Jack dau","co tam tren + nut, cao 564","?"),
 ("ring","DAU U RL",         "RL_E_UHEAD",       R,"E","Dau U","cao 564, co tam tren","?"),
 ("ring","TANG DO",          "RL_E_NUT",         R,"E","Phu kien","dai 144x35, co le la dai oc/tang do","?"),
 # ---------- RINGLOCK : mat bang ----------
 ("ring","RL 1.2",           "RL_P_LEDGER_1200", R,"P","Giang ngang (MB)","","ok"),
 ("ring","RL 0.9",           "RL_P_LEDGER_0900", R,"P","Giang ngang (MB)","ve doc theo truc Y","ok"),
 ("ring","RL 0.6",           "RL_P_LEDGER_0600", R,"P","Giang ngang (MB)","ve doc theo truc Y","ok"),
 ("ring","DIA RL",           "RL_P_ROSETTE",     R,"P","Dia nut","","ok"),
 ("ring","GIAN GIAO RL 1.2", "RL_P_FRAME_1200x1200",R,"P","Khung MB","goc o tam cot trai-duoi","ok"),
 ("ring","KHUNG RL 1200x900","RL_P_FRAME_1200x900", R,"P","Khung MB","goc o tam cot trai-tren","ok"),
 ("ring","KHUNG RL 1200x600","RL_P_FRAME_1200x600", R,"P","Khung MB","","ok"),
 ("ring","KHUNG RL 900x900", "RL_P_FRAME_900x900",  R,"P","Khung MB","","ok"),
 ("ring","KHUNG RL 900x600", "RL_P_FRAME_900x600",  R,"P","Khung MB","","ok"),
 ("ring","KHUNG RL 600x600", "RL_P_FRAME_600x600",  R,"P","Khung MB","","ok"),
 # ---------- RINGLOCK : khoi ghep san (dynamic block goc) ----------
 ("ring","GIANG NGANG RL",   "RL_E_LEDGER_SET",  R,"E","Tap hop","gom 3 giang ngang","?"),
 ("ring","cheo ringlock dn", "RL_E_BRACE_SET",   R,"E","Tap hop","gom 3 cheo","?"),
 ("ring","KHUNG GIAO RL",    "RL_P_FRAME_SET",   R,"P","Tap hop","mat bang mau gom nhieu khung","?"),
 # ---------- GIAO NEM ----------
 ("nem","!AP GG VD",         "NEM_E_SAMPLE",     N,"E","Tap hop","ve mau 1 bo giao nem","?"),
 ("nem","CHAN DE",           "NEM_E_BASEJACK",   N,"E","Chan de","200x500","?"),
 ("nem","!AP DAU U500",      "NEM_E_UHEAD_500",  N,"E","Dau U","cao 551","ok"),
 ("nem","VD3-1200",          "NEM_E_VD3_1200",   N,"E","Khung/Gia do","150x1200","?"),
 ("nem","VD3-1225",          "NEM_E_VD3_1225",   N,"E","Khung/Gia do","1000x1225, co thanh cheo","?"),
 ("nem","!AP GIANG VD",      "NEM_E_PLATFORM",   N,"E","San/Ban sat","1210x263, co chan","?"),
 ("nem","!TNV_GIANG NEM 1200","NEM_P_LEDGER_1200",N,"P","Giang ngang (MB)","","ok"),
 ("nem","!TNV_GIANG NEM 800","NEM_P_LEDGER_0800",N,"P","Giang ngang (MB)","","ok"),
 ("nem","!MC NGANG GIAO NEM","NEM_P_NODE",      N,"P","Nut (MB)","98x98","ok"),
 ("nem","!AP MB VD",         "NEM_P_POST",       N,"P","Cot (MB)","300x300, vong tron + truc","?"),
 ("nem","cn",                "NEM_P_FRAME_1200x1200",N,"P","Khung MB","goc o tam cot tren-trai, mo rong xuong","ok"),
 ("nem","A$C4d4c6d54",       "NEM_P_FRAME_1200x800", N,"P","Khung MB","ten goc la ten rac","ok"),
 ("nem","! AP TY MOC GONG",  "NEM_E_TIE_HOOK",   N,"E","Phu kien","ty moc gong","?"),
 # ---------- CAY CHONG ----------
 ("nem","!CC1 CHONG DON",    "SHORE_E_SINGLE",   S,"E","Cay chong","chong don, cao ~2745","?"),
 ("nem","!CC1 CAY CHONG",    "SHORE_E_PROP",     S,"E","Cay chong","co 2 dau U","?"),
 ("nem","!CC1 CHONG TANG",   "SHORE_E_TELE",     S,"E","Cay chong","chong tang co 2 dau","?"),
 # ---------- COPPHA ----------
 ("nem","!AP THEP HOP",      "FORM_E_STEELBOX",  F,"E","Xa go thep hop","dai 600 (khoi ve), rong 101","?"),
 ("nem","!AP VAN - XAGO",    "FORM_E_PLY_JOIST", F,"E","Van + xa go","dai 1000, day 68","?"),
]
