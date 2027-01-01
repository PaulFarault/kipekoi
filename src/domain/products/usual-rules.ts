import type { Rule } from "./rules.ts";

/**
 * The rules there are at first: common words that tell what a product is, then how receipts often
 * shorten them. Few brands, and only those that say what it is. Users change them as they like.
 */
const WORDS: Record<string, string> = {
  Mouchoirs: "mouchoir, mouch, kleenex",
  "Papier toilette": "papier toilette, papier wc, ph",
  "Essuie-tout": "essuie tout, sopalin, et blanc, et compact, et decor, et clas",
  Lessive: "lessive, less, adoucissant, assouplissant, detachant, ariel, skip, persil lessive",
  Vaisselle:
    "vaisselle, lave vaisselle, liquide vaisselle, liq vais, liq vsl, lvsl, tab lave, tablette lave, rincage, regenerant, sel lave, sun, paic, finish, nettoyant lave, tab tt, capsule lave",
  Ménage:
    "nettoyant, nett, eponge, desinfectant, desinf, javel, detergent, anticalcaire, detartrant, deboucheur, debouch, gel wc, bloc wc, canard wc, canard fresh, serpilliere, balai, microfibre, lavette, vinaigre menager, vinaigre blanc, bicarbonate menager, acide citrique, acide citri, ventouse, insecticide, desodorisant, lingette menage, ling desinf, ling sol, cif, ajax, sanytol, briochin, vinaigre alco, ling soleil, lingette nettoyante, lingette desinfectante, eau javel, eau demineralisee, savon noir, gant",
  "Cuisine et sacs":
    "sac poubelle, sac poub, sac congelation, sac congel, sac souple, sac kraft, papier cuisson, papier sulfurise, papier alu, aluminium, film alimentaire, film etirable, filtre cafe, poche patissiere, poche patiss, papier kraft, pap kraft, handybag",
  Savon:
    "savon, lave main, lavant main, lav main, lav mn, gel main, creme lavante, creme lav, rech savo, creme lav main, sav liq",
  "Bricolage et piles":
    "pile, ampoule, amp led, adhesif, scotch, colle, glue, pate fixer, briquet, allumette, rallonge, multiprise",
  Hygiène:
    "shampooing, shampoing, shamp, douche, dentifrice, dent, deodorant, deo, rasoir, lames, mousse raser, gel raser, gillette, coton, serviette hygienique, tampon, protege slip, preservatif, durex, creme main, creme visage, creme hydratante, lait corps, maquillage, demaquillant, bain bouche, labell bad, pansement, alcool 70, lingette, cadum, elmex, signal, colgate, sanex, dove, nivea, vademec, pommette, creme raser, lait toilette, shp, creme solaire, eau toilette, eau parfum, parfum",
  Bébé: "couche, pampers, lait infantile, lait croissance, petit pot, biberon, lingette bebe, bledina, liniment",
  Animaux:
    "croquettes, litiere, friskies, whiskas, felix, pedigree, patee chat, patee chien, litiere chat, croquettes chat",
  "Sel, poivre et épices":
    "sel, poivre, ducros, curry, paprika, cumin, cannelle, epices, fleur sel, noix muscade, arome",
  "Huile, farine et sucre": "huile, sucre, farine, levure, maizena, vinaigre, fecule, bicarbonate",
  "Sauces et condiments":
    "sauce, sce, moutarde, mayonnaise, mayo, ketchup, vinaigrette, vinaigrt, cornichon, corni, capres, bouillon, jus citron, sauce soja, worcester, rouille, harissa, tabasco, fond veau, graisse canard, grais cnd",
  "Ail, oignons et échalotes": "ail, oignon, echalote",
  "Herbes aromatiques":
    "thym, basilic, ciboulette, persil, coriandre, menthe, romarin, laurier, aneth, gingembre, herbes provence, herbes aromatiques, estragon, origan",
  Lait: "lait, lactel, candia",
  Beurre: "beurre, margarine, printiligne",
  Café: "cafe, espresso, expresso, lungo, cappuccino, dosette, dos soup, nespresso, senseo, tassimo, cn, mal, pdt caps, carte noire, cartenoire",
  "Thé et infusions": "the, infusion, tisane, lipton yellow",
  "Petit déjeuner":
    "chocolat poudre, cacao, nesquik, poulain, ricore, cereale, muesli, cruesli, granola cereales, flocons, flocon avoine, confiture, conf, miel, sirop erable, pate tartiner, nutella, biscotte, creme marron, sirop agave, beurre cacahuete",
  Alcool:
    "vin, vin rouge, vin rose, biere, champagne, cremant, prosecco, mousseux, aop ht, aop als, aop alsace, aop marg, aop chab, aop crem, aop medoc, aop med, aop monb, aop rouss, aop saum, aop st, aop chinon, aop vouvray, aop al, aop brouilly, aop cotes, bordeaux, bourgogne, igp, igpoc, whisky, whiskey, rhum, vodka, gin, tequila, cognac, armagnac, ricard, pastis, liqueur, aperol, martini, porto, leffe, grimbergen, heineken, kronenbourg, desperados, cidre, chateau, cuvee, chenin, chardonnay, sauvignon, merlot, cabernet, riesling, muscadet, beaujolais, saint pourcain, cotes auxerre, cotes rhone, cotes provence, cotes bordeaux, creme cassis, touraine, pacherenc, entre mers",
  Eau: "eau, eau minerale, eau source, eau gazeuse, evian, volvic, vittel, contrex, cristaline, badoit, perrier, san pellegrino, hepar",
  Boissons:
    "jus, pj, nectar, soda, cola, coca, pepsi, orangina, schweppes, limonade, tonic, ice tea, the glace, lipton, red bull, redbull, energy, energ, energie, sirop, smoothie, smoothi, oasis, tropicana, sprite, capri sun, lait amande, lait avoine, lait soja, lait coco, boisson, multifruits, multipa, pamp, fanta orange, fanta citron, citronade, pomme presse, pommes pressees",
  Végétal:
    "vegetal, veggie, vegan, tofu, tempeh, seitan, happyvore, o kiss, happ, bacon vegetal, jambon vegetal, steak vegetal, steak soja, hache vegetal, veg, soja",
  Glaces: "glace, creme glacee, sorbet, batonnet glace, magnum, cornetto, haagen, ben jerry",
  Soupes: "lieb, soupe, soup, veloute, mouline, gaspacho",
  "Plats préparés":
    "pizza, lasagne, paella, couscous, cassoulet, choucroute, cannelloni, hachis, parmentier, tartiflette, moussaka, aligot, gratin, quiche, nem, cantonais, ravioli, sushi, maki, poke, piemontaise, taboule, ratatouille, ratatouil, salade composee, salade bowl, salad, sandwich, sdw, wrap, burger, hot dog, croque monsieur, panini, panuozzo, kebab, puree, nouilles instant, ramen, pates box, pates carb, plat cuisine, riz saute, brandade, brandad, acras, samoussa, samosa, flammekueche, flammenkueche, feuillete, tarte salee, traiteur, riz cantonais, tomates farcies, tarte feuilt, onigiri, bento, assort vapeur, rouleau print",
  Poisson:
    "poisson, saumon, truite, thon, cabillaud, colin, merlu, lieu, bar filet, dorade, crevette, gambas, moules, huitre, saint jacques, calamar, poulpe, crabe, maquereau, sardine, sard, anchois, hareng, rouget, surimi, coraya, rillette thon, rillette saumon, rillette sar, tarama, boulot, bulot, filet sole, noix jacques",
  Œufs: "oeuf",
  Charcuterie:
    "jambon, jbon, jb, jbn, saucisson, scisson, scson, scsn, scissn, saucisse seche, chorizo, bacon, lardon, lard, allumette lardon, allum, coppa, speck, serrano, serano, grison, bresaola, pancetta, pancet, guanciale, guanc, rosette, salami, mortadelle, mortad, terrine, terr, ter camp, pate campagne, pate croute, pate gd, pate prc, pate foie, gros pate, rillette, rillet, rilet, rilttemans, foie gras, boudin, andouille, mousse canard, poitrine, poitr, pave poivre, blanc poulet, blanc dinde, blc poulet, charcuterie, persille, p croute, scsson, couenne, couen, noix jambon, noix jbn, monique ranou, magret sech",
  Viande:
    "viande, boeuf, bov, bovine, vbov, vb, vp, veau, porc, agneau, lg, poulet, plt, dinde, canard, magret, lapin, steak, hache, entrecote, bavette, roti, escalope, paupiette, blanquette, cotes, cotelette, crepinette, saucisse, scisse, scsses, merguez, chipolata, toulouse, cuisse, cuiss, aiguillette, filet mignon, cordon bleu, nuggets, halopack, char sh, pot au feu, pintad, volaille, saucsse, emince, noix veau",
  Fromage:
    "fromage, fge, comte, emmental, emment, gruyere, rape, mozzarella, mozz, parmesan, parm, grana, camembert, brie, roquefort, bleu, tomme, tome, cantal, raclette, racl, morbier, reblochon, mont or, brebis, chevre, feta, cheddar, chedda, gouda, edam, mimolette, nectaire, nectair, ossau, marcellin, maroilles, munster, ste maure, ricotta, mascarpone, burrata, scamorza, pecorino, halloumi, babybel, boursin, kiri, vache rit, st moret, philadelphia, croksel, meule, buche, st nectair, coeur savoie, shropshire, frmg, abondance, entremont",
  Crème: "creme fraiche, creme, crem, creme liquide, cr fr, cr frai, cr fraiche, bridelice",
  "Yaourts et desserts":
    "yaourt, yrt, yt, yop, skyr, fromage blanc, from blanc, from bl, from blc, petit suisse, ff nat, ff nature, frge, faisselle, kefir, creme dessert, tiramisu, panna cotta, mousse chocolat, flan, riz lait, liegeois, veloute nature, veloute nat, veloute natur, activia, danette, uf fer, entremets, spe lait, perle lait, fge blanc, creme caramel, creme brulee, creme vanille, creme chocolat",
  Pain: "pain, baguette, baguet, tradition, boule, campagne, ficelle, brioche, croissant, pain chocolat, viennoiserie, krisprolls, harrys, wasa, bag base, tortilla, pita, naan, toast, har am, har amer",
  "Riz, semoule et légumes secs":
    "riz, quinoa, semoule, boulgour, ble, lentille, pois casse, polenta, haricot sec, haricots secs",
  "Pâtes à tarte et à pizza":
    "pate pizza, pate feuilletee, pate brisee, pate sablee, pizza fine, p brisee, pinsa, feuille brick, brick, galettes bret, p feuillt, galette ble, galet ble",
  Pâtes:
    "pates, pasta, spaghetti, spaghet, penne, coquillette, tagliatelle, taglia, linguine, macaroni, fusilli, farfalle, rigatoni, elicoid, elecoid, pappardelle, pappard, mafald, vermicelle, gnocchi, tortellini, tortell, girasoli, nouille, feuille lasagne, feuille lasa, barilla, rummo, semi di",
  "Sauces pour pâtes":
    "pesto, sauce bolognaise, sce tomate, sce prov, arrabbiata, arrabb, bolognaise, carbonara, concentre tomate, conc tomat, puree tomate, coulis tomate, pulpe tomate, passata, tomacouli, tomates pelees, tomates peles, tomate sechee, tomate sech, tomates sec, sauce champ, sauce pesto, sce pesto, sauce arrabbiata, sauce tomat",
  Compotes: "compote, puree pomme, puree pom, ssa, des frt, pomme ssa, pom pote",
  "Chocolat et bonbons":
    "chocolat, choco, bonbon, haribo, lutti, chewing gum, kinder, kind, milka, lion, kit kat, m&m, rocher, nestle dessert, lindt",
  "Apéritif et fruits secs":
    "chips, brets, pringles, belin, curly, cracker, crakers, bretzel, sticks, crouton, crout, cacahuete, cacah, cajou, noix, noisette, amande, pistache, olive, houmous, guacamole, tzatziki, tapenade, blini, aperitif, fruit sec",
  "Biscuits et gâteaux":
    "biscuit, gateau, cookie, madeleine, mad, gaufre, gaufrette, crepe, cake, barre cereales, oreo, bn, granola, gran pkt, prince, cigarettes, tuiles, florentine, tartelette, dinosaurus, extra moeln, galet moel, genoise, gouter, tarte, bisc, pate amande",
  Fruits:
    "fruit, pomme, poire, banane, orange, clementine, mandarine, citron, pamplemousse, lime, kiwi, ananas, mangue, avocat fruit, raisin, fraise, framboise, myrtille, mure, cerise, peche, nectarine, abricot, prune, pruneau, melon, pasteque, figue, grenade, datte, litchi, rhubarbe, salade fruit",
  Légumes:
    "legume, tomate, salade, laitue, mache, roquette, roque, sucrine, endive, concombre, courgette, aubergine, poivron, carotte, pomme terre, pommes terre, pdt, patate douce, navet, radis, betterave, celeri, poireau, chou, brocoli, epinard, haricot, haric, hrcts, har, hv, petit pois, pois chiche, pois, feve, asperge, asprg, artichaut, fenouil, courge, potiron, potimarron, champignon, morille, avocat, mais, frites, crudite, crud, macedoine, mc cain, mach, coeur laitue, frisee, butternut, jeune pous, jeune pou, pomme dauphine, pomme noisette, pomme duchesse",
  "Non alimentaire":
    "serviette, bougie, carte, carterie, cahier, stylo, jouet, peluche, livre, magazine, journal, chaussette, collant, t shirt, mules, cabas, sac dos, fleur, bouquet, plante, verre, assiette, poele, casserole, pokemon, fer vapeur, fer repasser, papier cadeau, ballon, parapluie, accessoires, couvert",
};

/** Until the user chooses: only what is used up by a whole home, whoever eats what. */
export const USUALLY_SHARED: string[] = [
  "Cuisine et sacs",
  "Essuie-tout",
  "Lessive",
  "Ménage",
  "Mouchoirs",
  "Papier toilette",
  "Savon",
  "Vaisselle",
];

/** The first rules, with those to share. */
export const usualRules = (shared: string[] = USUALLY_SHARED): Rule[] =>
  Object.entries(WORDS).map(([name, words]) => ({
    id: name,
    name,
    words: words.split(", "),
    share: shared.includes(name) ? "everyone" : "payer",
  }));
