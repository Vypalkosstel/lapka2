/**
 * quests.js — Definice úkolů a úkolových řad pro TW klon
 * Popis úkolů přeložen z oficiálních stránek podpory InnoGames.
 */

const QUESTLINES = [
  {
    id: 'construction', name: 'Výstavba',
    unlock: { type: 'always' },
    questline_reward: { type: 'item', name: 'Privilej' },
    quests: [
      { id:'con_01', title:'Začínáme', description:'Vítej, můj pane, a vítej ve Tribal Wars. V tomto světě musíš bojovat proti jiným hráčům — v reálném čase — abys je dobyl a prohlásil tento svět za svůj. Mé jméno je Pavel a jako tvůj věrný paladin tě budu co nejlépe provázet a učit tě, jak přežít v tomto drsném světě. Až budeš připraven, můžeme začít!', goals:[{type:'building',building:'wood',level:1}], rewards:[] },
      { id:'con_02', title:'Základní produkce', description:'V této hře vše, co postavíš, naverbuješ nebo prozkoumáš, bude vyžadovat suroviny. Existují tři suroviny: Železo, Hlína a Dřevo. Suroviny pochází z produkčních budov. Čím vyšší úrovně dosáhnou, tím více surovin ti budou produkovat.', goals:[{type:'building',building:'stone',level:1},{type:'building',building:'iron',level:1}], rewards:[] },
      { id:'con_03', title:'Zlepšení produkce', description:'Když přijdeš do nového světa, tvá vesnice bude chráněna před útoky nepřátel. Využij tuto cennou dobu zaručené bezpečnosti k vylepšení svých produkčních budov!', goals:[{type:'building',building:'wood',level:2},{type:'building',building:'stone',level:2}], rewards:[] },
      { id:'con_04', title:'Nové a lepší', description:'Z Hlavní budovy můžeš dohlížet na stavbu a vylepšování všech budov ve své vesnici. Čím vyšší úrovně dosáhne tvá Hlavní budova, tím rychleji budou tvoji vesničané stavět a vylepšovat budovy.', goals:[{type:'building',building:'main',level:2}], rewards:[] },
      { id:'con_05', title:'Plody práce', description:'Dokončení stavby jakékoli budovy ti přinese suroviny jako odměnu. Podívej se na záložku Odměny a tyto suroviny si vyzvedni!', goals:[{type:'claim_reward',count:1}], rewards:[] },
      { id:'con_06', title:'Nabírání tempa', description:'Kolem tebe ostatní vesnice rostou. Je to závod a ty se musíš ujistit, že máš dostatek surovin k růstu. Vylepšuj produkční budovy a využívej možnost okamžité výstavby, aby sis nepromarnil čas.', goals:[{type:'building',building:'wood',level:3},{type:'building',building:'stone',level:3}], rewards:[] },
      { id:'con_07', title:'Vojenská infrastruktura', description:'V Tribal Wars není velitel nic bez svých vojsk. Jsou jedinou věcí, která chrání tvé suroviny a budovy, a umožňují ti drancovat suroviny z nepřátelských vesnic a nakonec dobývat sousedy! Je čas postavit Kasárna, abychom mohli začít verbovat vlastní vojska.', goals:[{type:'building',building:'main',level:3},{type:'building',building:'barracks',level:1}], rewards:[] },
      { id:'con_08', title:'Více kapacity', description:'Tvé suroviny jsou uloženy ve Skladišti. Jakmile se Skladiště naplní, nebudeš moci shromažďovat další suroviny. Je důležité hlídat kapacitu skladu — plné skladiště je stejně škodlivé pro tvůj růst jako prázdné. Navíc počet obyvatel vesnice závisí na úrovni Selského dvora. Malý Selský dvůr bude brzdit růst tvé vesnice!', goals:[{type:'building',building:'storage',level:2},{type:'building',building:'farm',level:2}], rewards:[] },
      { id:'con_09', title:'Pokračujeme dál', description:'Suroviny jsou klíčem k tvému úspěchu — měl bys vylepšovat produkční budovy, kdykoli můžeš!', goals:[{type:'building',building:'wood',level:4},{type:'building',building:'stone',level:4}], rewards:[{type:'item',name:'Stavební booster (10%)'}] },
      { id:'con_10', title:'Rostoucí produkce', description:'Máš-li suroviny — využij je! Měl bys vždy vylepšovat budovy a verbovat vojska. Pokud ti chybí suroviny, vylepši produkční budovy.', goals:[{type:'building',building:'wood',level:5},{type:'building',building:'stone',level:5},{type:'building',building:'iron',level:3}], rewards:[] },
      { id:'con_11', title:'Vědění je moc', description:'V Tribal Wars existuje mnoho různých typů jednotek. Některé z těch nejsilnějších však musí být nejprve prozkoumány v Kovárně. Je čas postavit naši vlastní Kovárnu a vylepšit naši armádu!', goals:[{type:'building',building:'main',level:5},{type:'building',building:'smith',level:1}], rewards:[{type:'item',name:'Vlajka',level:1}] },
      { id:'con_12', title:'Zabezpečení hranic', description:'Hradby jsou mocná obranná budova, která zvyšuje efektivitu obranných jednotek — je velmi důležité, abys je postavil a udržoval vylepšené!', goals:[{type:'building',building:'wall',level:1}], rewards:[] },
      { id:'con_13', title:'Obchodování', description:'I když si vždy můžeme sbírat vlastní suroviny a krást je od jiných hráčů, můžeme s nimi také klidně obchodovat. Pojďme postavit Tržiště!', goals:[{type:'building',building:'market',level:1}], rewards:[] },
      { id:'con_14', title:'Velitelské struktury', description:'Hlavní budova, Kasárna a Hradby jsou jedny z nejdůležitějších budov ve tvé vesnici. Umožňují rychleji stavět a vylepšovat budovy, rychleji verbovat vojska a chránit tvé cenné suroviny před útočníky. Pojďme je vylepšit, aby naše vesnice mohla dál prosperovat.', goals:[{type:'building',building:'main',level:7},{type:'building',building:'barracks',level:5},{type:'building',building:'wall',level:5}], rewards:[{type:'item',name:'Vlajka',level:1}] },
      { id:'con_15', title:'Informační válka', description:'Vylepšování budov odemkne nové typy staveb! Vylepši Hlavní budovu a Kovárnu, abys odemkl a postavil Stáj! Stavbou Stáje získáš přístup k verbování Špiónů, kteří mohou odhalit informace o jiných vesnicích.', goals:[{type:'building',building:'main',level:10},{type:'building',building:'smith',level:5},{type:'building',building:'stable',level:1}], rewards:[{type:'units',unit:'spy',amount:10}] },
      { id:'con_16', title:'Budování hlavního města I', description:'Je důležité pokračovat ve vylepšování produkčních budov, kdykoli máš možnost — bez nich nebudeš schopen udržovat produkci vojsk a budov!', goals:[{type:'building',building:'wood',level:10},{type:'building',building:'stone',level:10},{type:'building',building:'iron',level:8}], rewards:[] },
      { id:'con_17', title:'Budování hlavního města II', description:'Musíme udržovat Hradby vesnice vysoké a pevné — jsou největším faktorem při obraně a mohou rozhodnout mezi porážkou a vítězstvím. Pojďme je dále vylepšit, aby chránily naše suroviny.', goals:[{type:'building',building:'main',level:12},{type:'building',building:'wall',level:10}], rewards:[] },
      { id:'con_18', title:'Budování hlavního města III', description:'Je důležité neustále vylepšovat suroviny, abys měl vždy dostatek surovin pro verbování vojsk a vylepšování budov. Pokud se ti často nedostává surovin, možná jsou tvé produkční budovy na příliš nízké úrovni!', goals:[{type:'building',building:'wood',level:16},{type:'building',building:'stone',level:16},{type:'building',building:'iron',level:15}], rewards:[] },
      { id:'con_19', title:'Budování hlavního města IV', description:'Tvá Hlavní budova zkracuje dobu potřebnou na dokončení staveb a vylepšení — nyní by byl dobrý čas ji dále vylepšit!', goals:[{type:'building',building:'main',level:15}], rewards:[] },
      { id:'con_20', title:'Cesta dobytí I', description:'Všechny budovy mají maximální úroveň — produkční budovy jako Dřevorubec mají jedny z nejvyšších, zatímco jiné budovy mohou mít mnohem nižší maximum. Pojďme pokračovat v rozšiřování produkčních budov!', goals:[{type:'building',building:'wood',level:20},{type:'building',building:'stone',level:20},{type:'building',building:'iron',level:20}], rewards:[] },
      { id:'con_21', title:'Cesta dobytí II', description:'Kovárna je důležitá pro odemykání nových jednotek, ale bude také potřeba později, až přijde čas dobývat jiné vesnice. Teď, když tvé suroviny vzrostly a armáda je větší, je čas ji vylepšit!', goals:[{type:'building',building:'smith',level:10}], rewards:[] },
      { id:'con_22', title:'Cesta dobytí III', description:'Nyní je čas na další fázi Tribal Wars: dobývání a válčení. Abychom se připravili, musíme vylepšit Hlavní budovu a Kovárnu!', goals:[{type:'building',building:'main',level:20},{type:'building',building:'smith',level:15}], rewards:[] },
      { id:'con_23', title:'Cesta dobytí IV', description:'Nyní je čas dokončit naše Hradby, aby naše obrana proti příchozím útokům byla silná. Vylepši Hradby!', goals:[{type:'building',building:'wall',level:20}], rewards:[] },
      { id:'con_24', title:'Cesta dobytí V', description:'Nyní musíme dokončit vylepšení Kovárny, abychom odemkli Panský dvůr! S Panským dvorem v naší vesnici budeme moci verbovat mocné jednotky Šlechtic — to nám umožní dobývat jiné vesnice! Odvedl jsi skvělou práci, můj pane.', goals:[{type:'building',building:'snob',level:1}], rewards:[] }
    ]
  },
  {
    id: 'looting', name: 'Plenění',
    unlock: { type: 'building', building: 'barracks', level: 1 },
    questline_reward: { type: 'item', name: 'Surovinový balíček (10%)' },
    quests: [
      { id:'loot_01', title:'Připrav se na plenění', description:'Tvá armáda má mnoho využití, včetně krádeže surovin z jiných vesnic. Vylepši Kasárna a připrav se na drancování!', goals:[{type:'building',building:'barracks',level:2}], rewards:[{type:'units',unit:'spear',amount:10},{type:'units',unit:'sword',amount:10}] },
      { id:'loot_02', title:'Na rozkaz!', description:'Zatímco produkční budovy pomalu generují suroviny v průběhu času, tvá Kasárna vyžadují ruční verbování vojsk. Jdi tam nyní a naverbuj několik jednotek!', goals:[{type:'recruit_any',min:1}], rewards:[] },
      { id:'loot_03', title:'Budování armády', description:'Jak vidíš, verbování jednotek zabírá čas. Vylepšením Kasáren se zkrátí doba verbování jednotek.', goals:[{type:'building',building:'barracks',level:3}], rewards:[] },
      { id:'loot_04', title:'Dodatečný příjem', description:'Naše produkční budovy mohou produkovat jen omezené množství surovin. Dlouhodobý úspěch bude určen tím, kolik dalších surovin dokážeme získat z okolních vesnic. Teď, když máme vojska k dispozici, měli bychom je vyslat drancovat suroviny z jiných vesnic.', goals:[{type:'attack',count:1}], rewards:[] },
      { id:'loot_05', title:'Počátek armády', description:'Jak získáváš více surovin, můžeš do fronty přidat další jednotky během verbování. Snaž se ale nenechat frontu verbování příliš narůst. Je stále důležité zároveň investovat do dalších budov.', goals:[{type:'recruit_any',min:1}], rewards:[{type:'units',unit:'spear',amount:10},{type:'units',unit:'sword',amount:10}] },
      { id:'loot_06', title:'Mobilizace', description:'Měl bys se vždy soustředit na budování armády. Bez vojsk pro obranu bude tvá vesnice drancována ostatními hráči a nakonec vymazána z mapy. Neustále verbuj jednotky a posílej útoky ke krádeži surovin.', goals:[{type:'population',min:40}], rewards:[] },
      { id:'loot_07', title:'Přehled pokroku', description:'Zprávy jsou generovány pro mnoho akcí ve hře. Bitvy generují podrobné zprávy o výsledcích útoků. Špióni mohou dokonce odhalit vojska a budovy vesnice.', goals:[{type:'read_report',count:1}], rewards:[] },
      { id:'loot_08', title:'Do zbraně', description:'Pokud zřídíš Milici, můžeš povolat místní obyvatelstvo na pomoc při obraně jejich domovů, aby odradili nepřítele od útoku. Povolání obyvatelstva od jejich úkolů dočasně negativně ovlivní míru produkce surovin.', goals:[{type:'use_feature',feature:'militia'}], rewards:[] },
      { id:'loot_09', title:'Druhý útok', description:'Měl bys využívat všechna dostupná vojska k drancování. Najdi další barbarskou vesnici ve svém okolí a pošli druhý útok. Posílání útoků na barbarské vesnice co nejčastěji je důležitý způsob, jak získávat suroviny a rozvíjet svou vesnici rychleji než okolní konkurence.', goals:[{type:'attack',count:1}], rewards:[] },
      { id:'loot_10', title:'Dva útoky', description:'Pro optimální sběr surovin bys měl posílat více útoků najednou. Použij své nové vojenské jednotky a pošli další dva útoky.', goals:[{type:'plunder',total:2}], rewards:[] },
      { id:'loot_11', title:'Pálení a plenění', description:'Nepřetržitý tok útoků zajistí, že získáš suroviny potřebné k rychlejšímu růstu než tvoji sousedé. Naplň své Skladiště surovinami z jiných vesnic jejich útokem a drancováním. Vypleň 5 vesnic co nejdříve.', goals:[{type:'plunder',total:5}], rewards:[{type:'item',name:'Loot Assistant (3 dny)'}] },
      { id:'loot_12', title:'Snadné plenění', description:'Loot Assistant je prémiová funkce, která výrazně zjednodušuje drancování snížením úsilí potřebného k útoku na barbary. Vyzkoušej ji vytvořením šablony a použitím k útoku na barbarskou vesnici.', goals:[{type:'use_feature',feature:'loot_assistant'}], rewards:[] },
      { id:'loot_13', title:'Zvyšování plenění', description:'Tvá vesnice roste a nyní máš nástroje k drancování více okolních vesnic. Vyšli svá vojska, aby tvá vesnice prosperovala, a nezapomeň neustále budovat svou útočnou armádu!', goals:[{type:'plunder',total:20}], rewards:[] }
    ]
  },
  {
    id: 'paladin_training', name: 'Trénink paladina',
    unlock: { type: 'building', building: 'main', level: 4 },
    questline_reward: { type: 'item', name: 'Mistr zbraní' },
    quests: [
      { id:'pal_01', title:'Důstojný monument', description:'Paladin je jedna z nejmocnějších jednotek ve hře. Budeme potřebovat Sochu, abychom jednoho naverbovali.', goals:[{type:'building',building:'statue',level:1}], rewards:[] },
      { id:'pal_02', title:'Nejsilnější bojovník', description:'Paladin je zvláště silná jednotka a může posílit tvou armádu doma i při útocích. Může se učit dovednosti a získávat úrovně a poskytovat pasivní bonusy vesnici. Můžeš mít jen omezený počet paladinů.', goals:[{type:'recruit_paladin',count:1}], rewards:[{type:'items',name:'Vlajka',amount:3}] },
      { id:'pal_03', title:'Začátek cesty', description:'Tvůj paladin je zvláště silná jednotka. Může získávat zkušenostní body z různých úkolů, jako je účast v boji, trénink nebo pomoc při stavbě budov ve tvé vesnici. Zkušenostní body umožňují paladinovi získávat úrovně a učit se různé dovednosti.', goals:[{type:'paladin_level',level:2}], rewards:[] },
      { id:'pal_04', title:'Nový druh vědění', description:'Tvůj paladin se může naučit různé dovednosti, které pomáhají tvým vojskům a vesnicím. Pokaždé, když tvůj paladin získá úroveň, obdržíš Knihu dovedností. Knihu dovedností můžeš použít k naučení paladina dovednosti. Každá dovednost má 4 úrovně a použití Knihy dovedností naučí paladina jednu úroveň dovednosti.', goals:[{type:'use_skill_book',count:1}], rewards:[] },
      { id:'pal_05', title:'Sílení', description:'Jak tvůj paladin získává více úrovní útokem, pomocí při stavbě budov a tréninkem, bude získávat body dovedností a Knihy dovedností. Čím vyšší úrovně dosáhne tvůj paladin, tím více dovedností se může naučit a tím mocnější může být.', goals:[{type:'paladin_level',level:5}], rewards:[] },
      { id:'pal_06', title:'Pokročilý výcvik', description:'Tvůj paladin se může naučit různé dovednosti, které pomáhají tvým vojskům a vesnicím. Na nízkých úrovních je paladinovi dostupná pouze první úroveň dovedností. Když paladin získává úrovně, stávají se dostupnými další úrovně dovedností. Následující úrovně dovedností jsou dostupné na úrovních 8, 16 a 24.', goals:[{type:'paladin_level',level:8},{type:'use_skill_book',count:1}], rewards:[] },
      { id:'pal_07', title:'Tovaryš', description:'Použij Knihy dovedností ze svého inventáře ke zlepšení známých dovedností paladina. Třetí úroveň dovedností je dostupná ve stromu dovedností, pokud tvůj paladin dosáhl úrovně 16.', goals:[{type:'use_skill_book',count:1}], rewards:[] },
      { id:'pal_08', title:'Odborné studium', description:'Tvůj paladin se může naučit různé dovednosti, které pomáhají tvým vojskům a vesnicím. Když tvůj paladin dosáhne úrovně 16, stane se dostupnou třetí úroveň dovedností a na úrovni 24 se odemkne poslední úroveň. Tyto úrovně obsahují dovednosti, které prospívají tvé vesnici nebo armádám v útočných i obranných bitvách.', goals:[{type:'paladin_level',level:16},{type:'use_skill_book',count:1}], rewards:[] }
    ]
  },
  {
    id: 'paladin_revival', name: 'Oživení paladina',
    unlock: { type: 'event', event: 'paladin_died' },
    questline_reward: { type: 'item', name: 'Okamžité oživení paladina' },
    quests: [
      { id:'prev_01', title:'Druhá šance', description:'Tvůj paladin byl poražen v bitvě. To však není konec. Tvůj paladin může být oživen u Sochy a po oživení bude opět připraven k akci. Tvůj paladin neztratí své zkušenostní body ani naučené dovednosti, i když statečně padne na bojišti.', goals:[{type:'revive_paladin',count:1}], rewards:[] }
    ]
  },
  {
    id: 'another_paladin', name: 'Další paladin',
    unlock: { type: 'village_count', min: 3 },
    questline_reward: { type: 'item', name: 'Okamžité povolání paladina' },
    quests: [
      { id:'apal_01', title:'Druhý paladin', description:'Nyní, když jsi dobyl svou třetí vesnici, je pro tebe k dispozici druhý paladin. Druhého paladina můžeš naverbovat v jakékoli vesnici, kde není žádný paladin. Druhý paladin začíná na úrovni 1 a bez dovedností. V Soše také uvidíš přehled všech svých paladinů.', goals:[{type:'paladin_count',min:2}], rewards:[] }
    ]
  },
  {
    id: 'resources', name: 'Suroviny',
    unlock: { type: 'building', building: 'market', level: 1 },
    questline_reward: { type: 'item', name: 'Válečné úsilí' },
    quests: [
      { id:'res_01', title:'Obchodování', description:'S dokončeným Tržištěm ho můžeme využít k vytvoření první obchodní nabídky. Obchody jsou dobrým řešením, pokud máš přebytek jedné suroviny a nedostatek jiné.', goals:[{type:'create_trade_offer',count:1}], rewards:[{type:'item',name:'Vlajka',amount:1}] },
      { id:'res_02', title:'Obchodník', description:'Vylepšením Tržiště budeš moci přijímat více nabídek a posílat více surovin přímo ostatním.', goals:[{type:'building',building:'market',level:5}], rewards:[] },
      { id:'res_03', title:'Prodejce', description:'Použij Prémiovou burzu, pokud chceš koupit suroviny nebo prodat přebytečné suroviny za prémiové body.', goals:[{type:'visit_screen',screen:'premium_exchange'}], rewards:[] },
      { id:'res_04', title:'Vyvěšení vlajky', description:'Vlajka, kterou jsi obdržel jako odměnu za dokončení jednoho z předchozích úkolů, může být přiřazena tvé vesnici, aby jí poskytla bonusy.', goals:[{type:'use_feature',feature:'assign_flag'}], rewards:[{type:'item',name:'Vlajka',amount:1}] }
    ]
  },
  {
    id: 'diplomacy', name: 'Diplomacie',
    unlock: { type: 'points', min: 170 },
    questline_reward: { type: 'item', name: 'Edikt akademie' },
    quests: [
      { id:'dip_01', title:'Hodné jméno', description:'Přejmenování vesnice se provádí v Hlavní budově.', goals:[{type:'rename_village'}], rewards:[] },
      { id:'dip_02', title:'Vzhled je důležitý', description:'Tvůj hráčský profil je obraz, který promítáš ostatním hráčům. Vyplněný profil zvyšuje pravděpodobnost, že ostatní hráči s tebou budou chtít spolupracovat v Tribal Wars.', goals:[{type:'update_profile'}], rewards:[] },
      { id:'dip_03', title:'Vytvoř svůj účet', description:'Plná registrace účtu ti umožní přistupovat ke všem funkcím hry a také zajistí, že tvůj účet bude vždy dostupný v budoucnosti.', goals:[{type:'registered_account'}], rewards:[] },
      { id:'dip_04', title:'Moudrost starověku', description:'Vítej ve velkém a nebezpečném světě Tribal Wars. Abys mohl vést válku, musíš se naučit základy — naštěstí ti pomůžeme najít někoho, kdo ti pomůže na tvé cestě.', goals:[{type:'visit_screen',screen:'mentoring'}], rewards:[] },
      { id:'dip_05', title:'Moudrost starověku (Veterán)', description:'Jako veteránský hráč se kvalifikuješ pro náš systém mentoringu. Bojoval jsi ve válkách a nestál jsi — ale jsi připraven čelit výzvě přivést nového rekruta jeho prvními kroky?', goals:[{type:'visit_screen',screen:'mentoring'}], rewards:[] },
      { id:'dip_06', title:'Navazování kontaktů', description:'Na mapě nejsou jen barbarské vesnice, ale také vesnice jiných hráčů. Je moudré udržovat přátelské sousedské vztahy, abys byl v lepší pozici posuzovat činy svých konkurentů a možných spojenců.', goals:[{type:'send_message',count:1}], rewards:[] },
      { id:'dip_07', title:'Evakuace', description:'Tvá vojska mohou útočit na jiné vesnice, ale mohou být také umístěna jako posila. Posílání posily je také dobrou taktikou pro zachování armády. Pokud je síla příchozího útoku neznámá, můžeš vyslat svá vojska pryč, aby se mu vyhnula, a povolat je zpět, až budou potřeba.', goals:[{type:'send_support',count:1}], rewards:[] },
      { id:'dip_08', title:'Sám doma', description:'V Tribal Wars je koordinace se spojenci nezbytná pro skutečný úspěch. Kmeny jsou skupiny hráčů organizující své úsilí k dosažení vítězství. Můžeš také najít hráče, kteří ti pomohou naučit se hru.', goals:[{type:'visit_screen',screen:'tribe'}], rewards:[] },
      { id:'dip_09', title:'Na vrchol', description:'Zkontroluj Žebříček, pokud chceš vědět, jak si stojíš v tomto světě ve srovnání s ostatními hráči. Ale pozor, body samy o sobě neurčují, kdo je v nejlepší pozici. Silná armáda je vždy užitečnější než vysoký počet bodů, protože body nemají meče a štíty.', goals:[{type:'visit_screen',screen:'ranking'}], rewards:[] },
      { id:'dip_10', title:'Součást komunity', description:'Tribal Wars má oficiální komunitní fórum věnované průvodcům, tutoriálům a zpětné vazbě komunity. Navštiv toto fórum pro novinky o aktualizacích hry a událostech, komunitní diskuse a další!', goals:[{type:'visit_screen',screen:'forum'}], rewards:[] },
      { id:'dip_11', title:'Formuj budoucnost', description:'Bude to dlouhá cesta od nynějška do doby, kdy dosáhneme vítězství v tomto světě. Chceš-li se dozvědět více o podmínkách vítězství v tomto světě, navštiv obrazovku závěrečné hry.', goals:[{type:'visit_screen',screen:'endgame'}], rewards:[] }
    ]
  },
  {
    id: 'tribe', name: 'Kmen',
    unlock: { type: 'event', event: 'joined_tribe' },
    questline_reward: { type: 'item', name: 'Odznak nouze' },
    quests: [
      { id:'tribe_01', title:'Moc kmenů', description:'Jedna sněhová vločka je slabá, přesto lavina dokáže zničit celé lesy. Pokud chceš rozšířit svůj vliv, budeš potřebovat trochu pomoci. Rozhlédni se po mapě a zjisti, jaké kmeny máš ve svém okolí, a přidej se k tomu, který vypadá nejsilněji.', goals:[{type:'join_tribe'}], rewards:[] },
      { id:'tribe_02', title:'Místo setkání', description:'Kmenové fórum je místo, kde můžeš komentovat a ovlivňovat kmenový vývoj, války a diplomacii. Jdi a představ se svým novým spolukmenistům.', goals:[{type:'post_in_forum',count:1}], rewards:[] },
      { id:'tribe_03', title:'Velvyslanectví', description:'Pravidelná kontrola diplomatické obrazovky tě bude informovat o aliancích a nepřátelích.', goals:[{type:'visit_screen',screen:'diplomacy'}], rewards:[] },
      { id:'tribe_04', title:'Síla kmene', description:'Dokončení kmenových úkolů odemkne vylepšení, která prospívají celému kmeni. Dokonči jich co nejvíce, abys projevil svou podporu.', goals:[{type:'visit_screen',screen:'tribe_skills'}], rewards:[] }
    ]
  },
  {
    id: 'village_conquest', name: 'Dobytí vesnice',
    unlock: { type: 'building', building: 'snob', level: 1 },
    questline_reward: { type: 'item', name: 'Střední válečná truhla' },
    quests: [
      { id:'con2_01', title:'Jednotka pro expanzi', description:'Šlechtici se používají k dobývání jiných vesnic, což rozšiřuje tvou moc ve světě.', goals:[{type:'recruit_any',min:1}], rewards:[] },
      { id:'con2_02', title:'Pomalý útok', description:'Šlechtici cestují pomalu a k podpoře v bitvě vyžadují mnoho vojsk. Šlechtici jsou slabé jednotky a musí přežít útok, aby snížili věrnost vesnice. Když věrnost vesnice klesne na 0, bude dobyta a přidělena tobě. Jeden útok s několika šlechtici nemá kumulativní efekt na snížení věrnosti.', goals:[{type:'attack',count:1}], rewards:[] },
      { id:'con2_03', title:'Věrnost', description:'Dobytí vesnice vyžaduje snížení její věrnosti. Změnu věrnosti z úspěšného útoku můžeš zkontrolovat ve zprávě.', goals:[{type:'read_report',count:1}], rewards:[] },
      { id:'con2_04', title:'Rostoucí říše', description:'Konečně jsi připraven dobýt svou druhou vesnici a zvýšit svou moc a produkční kapacity.', goals:[{type:'village_count',min:2}], rewards:[] },
      { id:'con2_05', title:'Rostoucí říše II', description:'Třetí vesnici sleduj pouze v případě, že ji budeš schopen řádně podporovat obranou. Přemýšlej, jak můžeš specializovat další vesnice, aby pomohly tvé celkové strategii.', goals:[{type:'village_count',min:3}], rewards:[] }
    ]
  },
  {
    id: 'recruitment', name: 'Verbování',
    unlock: { type: 'recruit_any', min: 1 },
    questline_reward: { type: 'item', name: 'Válečný velitel' },
    quests: [
      { id:'rec_01', title:'Pokračuj ve verbování', description:'Tvá armáda je zdrojem úspěchu v Tribal Wars. Vojska se používají k útoku na vesnice a obraně proti nepřátelské agresi. Větší útoky jsou nezbytné k vyčištění dobře bráněných vesnic a velká stálá armáda je důležitým způsobem, jak chránit tvé suroviny.', goals:[{type:'population',min:50}], rewards:[] },
      { id:'rec_02', title:'Rozhodující faktory', description:'Existuje mnoho faktorů, které ovlivňují, kdo vyhraje útok, včetně úrovně Hradeb, počtu vojsk a Štěstí. Simulátor můžeš použít k experimentování s těmito faktory pro přesné plánování bitvy.', goals:[{type:'use_feature',feature:'simulator'}], rewards:[{type:'item',name:'Vlajka',amount:1}] },
      { id:'rec_03', title:'Městská stráž', description:'Různé jednotky jsou lepší pro útok nebo obranu. I malé množství Šermířů stačí k odrazení nepřátel od častého cílení na tebe.', goals:[{type:'population',min:100}], rewards:[{type:'units',unit:'sword',amount:10}] },
      { id:'rec_04', title:'Budování armády I', description:'Pokud je tvá vesnice prázdná, snadno ji dobydou nebo vyloupí. Měl bys vždy verbovat jednotky zároveň s vylepšováním vesnice.', goals:[{type:'population',min:200}], rewards:[] },
      { id:'rec_05', title:'Budování armády II', description:'Při verbování jednotek nezapomeň spravovat místo na farmě vylepšováním Selského dvora, aby verbování nikdy nepřestalo.', goals:[{type:'population',min:500}], rewards:[] },
      { id:'rec_06', title:'Budování armády III', description:'Je důležité udržovat obranná vojska v první vesnici, ale měl bys také zvýšit svůj útok, abys mohl drancovat častěji a nakonec dobýt další vesnici.', goals:[{type:'population',min:800}], rewards:[] },
      { id:'rec_07', title:'Budování armády IV', description:'Statistiky každé jednotky můžeš zkontrolovat kliknutím na název jednotky.', goals:[{type:'population',min:1250}], rewards:[] },
      { id:'rec_08', title:'Budování armády V', description:'Konečně jsi naverboval svou první malou armádu. Pokračuj dál.', goals:[{type:'population',min:2000}], rewards:[] },
      { id:'rec_09', title:'Budování armády VI', description:'Vyvaž fronty verbování s vylepšováním budov. Optimální růst je definován simultánním rozšiřováním armády a vesnice.', goals:[{type:'population',min:4000}], rewards:[{type:'item',name:'Vlajka',level:2}] },
      { id:'rec_10', title:'Budování armády VII', description:'Tvé jednotky jsou nesmírně cenné, protože vyžadují čas a suroviny. Když jsi pod útokem, pošli útočná vojska do bezpečné vesnice, aby se předešlo ztrátám, a zahajuj útoky pouze tehdy, pokud přinesou strategickou výhodu.', goals:[{type:'population',min:5000}], rewards:[] },
      { id:'rec_11', title:'Budování armády VIII', description:'S přibývajícími body se tvá vesnice stává atraktivnější pro ostatní hráče, kteří ji chtějí dobýt. Vždy udržuj obranná vojska doma pro ochranu proti nepřátelské agresi.', goals:[{type:'population',min:7000}], rewards:[] },
      { id:'rec_12', title:'Budování armády IX', description:'Tvá armáda vypadá impozantně, ale nebude kompletní, dokud nebude naverbována poslední možná jednotka. Pokračuj ve stavbě, ale zvažuj okolní vesnice pro dobývání.', goals:[{type:'population',min:8000}], rewards:[] }
    ]
  },
  {
    id: 'cavalry', name: 'Jezdectvo',
    unlock: { type: 'building', building: 'stable', level: 1 },
    questline_reward: { type: 'item', name: 'Posílení stájí' },
    quests: [
      { id:'cav_01', title:'Výzkum je klíč', description:'V Tribal Wars existuje mnoho typů vojsk se specifickým využitím. Špión odhaluje klíčové informace o nepřátelské vesnici a velikosti armády. Prozkoumej jednotku Špión v Kovárně.', goals:[{type:'use_feature',feature:'research_spy'}], rewards:[] },
      { id:'cav_02', title:'Válečné hry', description:'Špióni ignorují ostatní vojska při útoku na vesnice a mohou být zastaveni pouze vlastními Špióny nepřítele. Čím více Špionů přežije, tím více informací obdržíš.', goals:[{type:'attack',count:1}], rewards:[] },
      { id:'cav_03', title:'Jezdectvo přichází', description:'Stáj poskytuje přístup k mocné útočné jednotce: Lehkému jezdci. Vylepši Stáj, aby splňovala požadavky na výzkum.', goals:[{type:'building',building:'stable',level:3}], rewards:[{type:'units',unit:'light_cav',amount:3}] },
      { id:'cav_04', title:'Nájezdníci!', description:'Lehcí jezdci jsou mocné jednotky v útocích. Jsou rychlí a mohou při drancování přenést velké množství surovin. Použij je ke krádeži surovin nebo ve velkých útocích k vyčištění obranných armád.', goals:[{type:'recruit_cavalry',min:10}], rewards:[{type:'item',name:'Vlajka',amount:1}] },
      { id:'cav_05', title:'Stupňování války', description:'S více Lehkými jezdci můžeš výrazně zvýšit svou schopnost drancovat suroviny z jiných vesnic. Posílej drancovací útoky co nejčastěji.', goals:[{type:'recruit_cavalry',min:20}], rewards:[] }
    ]
  }
];

// Mapování klíčů budov na názvy sloupců v DB
const BUILDING_KEY_MAP = {
  main:'main', barracks:'barracks', stable:'stable', garage:'garage',
  snob:'snob', smith:'smith', place:'place', statue:'statue',
  market:'market', wood:'wood', stone:'stone', iron:'iron',
  farm:'farm', storage:'storage', wall:'wall', church:'church'
};

function isQuestlineUnlocked(ql, gs) {
  const u = ql.unlock;
  switch (u.type) {
    case 'always': return true;
    case 'building': return ((gs.buildings||{})[BUILDING_KEY_MAP[u.building]||u.building]||0) >= u.level;
    case 'points':   return (gs.points||0) >= u.min;
    case 'event':    return (gs.events||[]).includes(u.event);
    case 'village_count': return (gs.village_count||1) >= u.min;
    case 'recruit_any': return (gs.units_ever_recruited||0) >= u.min;
    default: return false;
  }
}

function checkGoal(goal, gs) {
  switch (goal.type) {
    case 'building':        return ((gs.buildings||{})[BUILDING_KEY_MAP[goal.building]||goal.building]||0) >= goal.level;
    case 'claim_reward':    return (gs.rewards_claimed||0) >= (goal.count||1);
    case 'attack':          return (gs.attacks_sent||0) >= (goal.count||1);
    case 'plunder':         return (gs.plunder_count||0) >= (goal.total||1);
    case 'population':      return (gs.population||0) >= (goal.min||1);
    case 'read_report':     return (gs.reports_read||0) >= (goal.count||1);
    case 'use_feature':     return (gs.features_used||[]).includes(goal.feature);
    case 'visit_screen':    return (gs.screens_visited||[]).includes(goal.screen);
    case 'send_message':    return (gs.messages_sent||0) >= (goal.count||1);
    case 'send_support':    return (gs.support_sent||0) >= (goal.count||1);
    case 'create_trade_offer': return (gs.trade_offers||0) >= (goal.count||1);
    case 'recruit_any':     return (gs.units_ever_recruited||0) >= (goal.min||1);
    case 'recruit_cavalry': return (gs.cavalry_recruited||0) >= (goal.min||1);
    case 'recruit_paladin': return (gs.paladins_recruited||0) >= (goal.count||1);
    case 'paladin_count':   return (gs.paladins_recruited||0) >= (goal.min||1);
    case 'revive_paladin':  return (gs.paladins_revived||0) >= (goal.count||1);
    case 'paladin_level':   return (gs.paladin?.level||0) >= goal.level;
    case 'use_skill_book':  return (gs.skill_books_used||0) >= (goal.count||1);
    case 'join_tribe':      return !!(gs.tribe?.id);
    case 'post_in_forum':   return (gs.forum_posts||0) >= (goal.count||1);
    case 'rename_village':  return !!(gs.village_renamed);
    case 'update_profile':  return !!(gs.profile_updated);
    case 'registered_account': return !!(gs.account_registered);
    case 'village_count':   return (gs.village_count||1) >= (goal.min||1);
    default: return false;
  }
}

function computeQuestState(progress={}, gameState={}) {
  const state = {};
  for (const ql of QUESTLINES) {
    const unlocked = isQuestlineUnlocked(ql, gameState);
    let prevCompleted = true;
    const questsState = ql.quests.map(quest => {
      const alreadyDone = progress[quest.id]?.completed === true;
      const available = unlocked && prevCompleted;
      const goals = quest.goals.map(g => ({ ...g, done: alreadyDone || checkGoal(g, gameState) }));
      const allDone = goals.every(g => g.done);
      const completed = alreadyDone || (available && allDone);
      prevCompleted = completed;
      return { id:quest.id, title:quest.title, description:quest.description, available, completed, goals, rewards:quest.rewards };
    });
    const completedCount = questsState.filter(q=>q.completed).length;
    state[ql.id] = {
      id:ql.id, name:ql.name, unlocked,
      completed: completedCount === ql.quests.length,
      questline_reward: ql.questline_reward,
      quests: questsState,
      progress: `${completedCount}/${ql.quests.length}`
    };
  }
  return state;
}

const BUILDING_REWARD_TABLE = {
  main:     {2:{wood:80,stone:80,iron:30},3:{wood:150,stone:120,iron:60},5:{wood:400,stone:350,iron:180},7:{wood:900,stone:700,iron:350},10:{wood:2000,stone:1500,iron:800},12:{wood:3500,stone:2800,iron:1400},15:{wood:6000,stone:5000,iron:2500},20:{wood:15000,stone:12000,iron:6000}},
  barracks: {1:{wood:80,stone:60,iron:40},2:{wood:150,stone:100,iron:70},3:{wood:280,stone:180,iron:110},5:{wood:700,stone:500,iron:280}},
  wood:     {1:{wood:50,stone:0,iron:0},2:{wood:100,stone:0,iron:0},3:{wood:170,stone:0,iron:0},4:{wood:260,stone:0,iron:0},5:{wood:380,stone:0,iron:0},10:{wood:1100,stone:0,iron:0},16:{wood:3800,stone:0,iron:0},20:{wood:7500,stone:0,iron:0}},
  stone:    {1:{wood:0,stone:50,iron:0},2:{wood:0,stone:100,iron:0},3:{wood:0,stone:170,iron:0},4:{wood:0,stone:260,iron:0},5:{wood:0,stone:380,iron:0},10:{wood:0,stone:1100,iron:0},16:{wood:0,stone:3800,iron:0},20:{wood:0,stone:7500,iron:0}},
  iron:     {1:{wood:0,stone:0,iron:50},3:{wood:0,stone:0,iron:170},8:{wood:0,stone:0,iron:750},15:{wood:0,stone:0,iron:2800},20:{wood:0,stone:0,iron:6500}},
  farm:     {1:{wood:40,stone:30,iron:0},2:{wood:80,stone:60,iron:0}},
  storage:  {1:{wood:60,stone:60,iron:20},2:{wood:120,stone:120,iron:40}},
  wall:     {1:{wood:0,stone:100,iron:80},5:{wood:0,stone:500,iron:300},10:{wood:0,stone:2000,iron:1200},20:{wood:0,stone:8000,iron:5000}},
  smith:    {1:{wood:100,stone:80,iron:60},5:{wood:600,stone:500,iron:300},10:{wood:2000,stone:1600,iron:1000},15:{wood:5000,stone:4000,iron:2500}},
  stable:   {1:{wood:200,stone:150,iron:100}},
  market:   {1:{wood:100,stone:100,iron:50},5:{wood:600,stone:600,iron:300}},
  statue:   {1:{wood:150,stone:100,iron:80}},
  snob:     {1:{wood:1000,stone:800,iron:600}}
};

function getClaimableRewards(buildings={}, claimedIds=[]) {
  const out = [];
  for (const [building, levels] of Object.entries(BUILDING_REWARD_TABLE)) {
    const cur = buildings[BUILDING_KEY_MAP[building]||building] || 0;
    for (const [lvlStr, reward] of Object.entries(levels)) {
      const level = parseInt(lvlStr);
      const id = `${building}_${level}`;
      if (cur >= level && !claimedIds.includes(id)) out.push({id, building, level, reward});
    }
  }
  return out;
}

module.exports = { QUESTLINES, computeQuestState, getClaimableRewards, BUILDING_REWARD_TABLE, BUILDING_KEY_MAP };