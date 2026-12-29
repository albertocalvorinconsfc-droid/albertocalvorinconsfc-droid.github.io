window.FC27_DATA = (() => {
  const LEAGUES = [
    {
      id: 'laliga',
      name: 'LaLiga EA Sports',
      country: 'España',
      flag: '🇪🇸',
      accent: '#ff4b44',
      clubs: [
        { id: 'rma', name: 'Real Madrid', short: 'RMA', ovr: 90, att: 92, mid: 90, def: 87, budget: 180, kit: '#f8fafc', kit2: '#1e293b', text: '#0f172a', stars: ['Mbappé', 'Vinícius Jr.', 'Bellingham', 'Valverde', 'Courtois'] },
        { id: 'fcb', name: 'FC Barcelona', short: 'FCB', ovr: 89, att: 90, mid: 90, def: 86, budget: 145, kit: '#1d4ed8', kit2: '#b91c1c', text: '#ffffff', stars: ['Lamine Yamal', 'Pedri', 'Raphinha', 'Dani Olmo', 'Cubarsí'] },
        { id: 'atm', name: 'Atlético de Madrid', short: 'ATM', ovr: 86, att: 87, mid: 85, def: 86, budget: 115, kit: '#dc2626', kit2: '#1e3a8a', text: '#ffffff', stars: ['Julián Álvarez', 'Griezmann', 'Oblak', 'Llorente', 'Barrios'] },
        { id: 'ath', name: 'Athletic Club', short: 'ATH', ovr: 84, att: 85, mid: 83, def: 84, budget: 80, kit: '#ef4444', kit2: '#111827', text: '#ffffff', stars: ['Nico Williams', 'Sancet', 'Unai Simón', 'Vivian', 'Iñaki Williams'] },
        { id: 'vil', name: 'Villarreal CF', short: 'VIL', ovr: 82, att: 83, mid: 83, def: 80, budget: 72, kit: '#facc15', kit2: '#1e3a8a', text: '#0f172a', stars: ['Álex Baena', 'Ayoze', 'Gerard Moreno', 'Parejo', 'Foyth'] },
        { id: 'rso', name: 'Real Sociedad', short: 'RSO', ovr: 82, att: 81, mid: 84, def: 82, budget: 75, kit: '#2563eb', kit2: '#f8fafc', text: '#ffffff', stars: ['Kubo', 'Zubimendi', 'Oyarzabal', 'Remiro', 'Brais Méndez'] },
        { id: 'bet', name: 'Real Betis', short: 'BET', ovr: 81, att: 81, mid: 82, def: 80, budget: 65, kit: '#16a34a', kit2: '#f8fafc', text: '#ffffff', stars: ['Isco', 'Lo Celso', 'Johnny Cardoso', 'Abde', 'Bartra'] },
        { id: 'sev', name: 'Sevilla FC', short: 'SEV', ovr: 80, att: 80, mid: 80, def: 80, budget: 62, kit: '#f1f5f9', kit2: '#dc2626', text: '#b91c1c', stars: ['Lukébakio', 'Badé', 'Isaac Romero', 'Saúl', 'Nyland'] }
      ]
    },
    {
      id: 'premier',
      name: 'Premier League',
      country: 'Inglaterra',
      flag: '🏴󠁧󠁢󠁥󠁮󠁧󠁿',
      accent: '#a855f7',
      clubs: [
        { id: 'mci', name: 'Manchester City', short: 'MCI', ovr: 90, att: 91, mid: 90, def: 88, budget: 210, kit: '#38bdf8', kit2: '#0f172a', text: '#082f49', stars: ['Haaland', 'Rodri', 'Foden', 'Gvardiol', 'Bernardo Silva'] },
        { id: 'ars', name: 'Arsenal', short: 'ARS', ovr: 88, att: 87, mid: 88, def: 89, budget: 170, kit: '#ef4444', kit2: '#facc15', text: '#ffffff', stars: ['Saka', 'Ødegaard', 'Saliba', 'Declan Rice', 'Gabriel'] },
        { id: 'liv', name: 'Liverpool', short: 'LIV', ovr: 88, att: 89, mid: 87, def: 88, budget: 165, kit: '#b91c1c', kit2: '#14b8a6', text: '#ffffff', stars: ['Salah', 'Van Dijk', 'Mac Allister', 'Alisson', 'Luis Díaz'] },
        { id: 'che', name: 'Chelsea', short: 'CHE', ovr: 85, att: 86, mid: 85, def: 83, budget: 160, kit: '#2563eb', kit2: '#f8fafc', text: '#ffffff', stars: ['Cole Palmer', 'Caicedo', 'Enzo Fernández', 'Nkunku', 'Reece James'] },
        { id: 'mun', name: 'Man. United', short: 'MUN', ovr: 84, att: 84, mid: 84, def: 83, budget: 150, kit: '#dc2626', kit2: '#111827', text: '#ffffff', stars: ['Bruno Fernandes', 'Mainoo', 'Garnacho', 'Lisandro', 'Onana'] },
        { id: 'tot', name: 'Tottenham', short: 'TOT', ovr: 84, att: 85, mid: 84, def: 82, budget: 130, kit: '#f8fafc', kit2: '#1e3a8a', text: '#0f172a', stars: ['Son', 'Maddison', 'Pedro Porro', 'Romero', 'Kulusevski'] },
        { id: 'new', name: 'Newcastle Utd', short: 'NEW', ovr: 83, att: 84, mid: 84, def: 82, budget: 140, kit: '#18181b', kit2: '#f8fafc', text: '#ffffff', stars: ['Isak', 'Bruno Guimarães', 'Gordon', 'Tonali', 'Botman'] },
        { id: 'avl', name: 'Aston Villa', short: 'AVL', ovr: 83, att: 84, mid: 83, def: 82, budget: 115, kit: '#7f1d1d', kit2: '#38bdf8', text: '#ffffff', stars: ['Watkins', 'Dibu Martínez', 'Tielemans', 'Rogers', 'Pau Torres'] }
      ]
    },
    {
      id: 'seriea',
      name: 'Serie A Enilive',
      country: 'Italia',
      flag: '🇮🇹',
      accent: '#0ea5e9',
      clubs: [
        { id: 'int', name: 'Inter de Milán', short: 'INT', ovr: 88, att: 88, mid: 88, def: 88, budget: 135, kit: '#1d4ed8', kit2: '#facc15', text: '#ffffff', stars: ['Lautaro Martínez', 'Barella', 'Bastoni', 'Çalhanoğlu', 'Thuram'] },
        { id: 'mil', name: 'AC Milan', short: 'MIL', ovr: 85, att: 86, mid: 84, def: 84, budget: 115, kit: '#dc2626', kit2: '#f8fafc', text: '#ffffff', stars: ['Rafael Leão', 'Theo Hernández', 'Maignan', 'Pulisic', 'Reijnders'] },
        { id: 'juv', name: 'Juventus', short: 'JUV', ovr: 85, att: 84, mid: 85, def: 86, budget: 120, kit: '#f8fafc', kit2: '#111827', text: '#0f172a', stars: ['Vlahović', 'Bremer', 'Yildiz', 'Koopmeiners', 'Cambiaso'] },
        { id: 'nap', name: 'SSC Napoli', short: 'NAP', ovr: 84, att: 85, mid: 84, def: 83, budget: 105, kit: '#38bdf8', kit2: '#1e293b', text: '#082f49', stars: ['Lukaku', 'McTominay', 'Buongiorno', 'Lobotka', 'Neres'] },
        { id: 'ata', name: 'Atalanta', short: 'ATA', ovr: 84, att: 85, mid: 84, def: 83, budget: 90, kit: '#1e40af', kit2: '#f8fafc', text: '#ffffff', stars: ['Lookman', 'Ederson', 'De Ketelaere', 'Retegui', 'Scalvini'] },
        { id: 'rom', name: 'AS Roma', short: 'ROM', ovr: 82, att: 83, mid: 82, def: 81, budget: 85, kit: '#991b1b', kit2: '#f59e0b', text: '#fef08a', stars: ['Dybala', 'Dovbyk', 'Mancini', 'Koné', 'Svilar'] }
      ]
    },
    {
      id: 'bundesliga',
      name: 'Bundesliga',
      country: 'Alemania',
      flag: '🇩🇪',
      accent: '#f43f5e',
      clubs: [
        { id: 'bay', name: 'Bayern Múnich', short: 'BAY', ovr: 89, att: 90, mid: 89, def: 86, budget: 175, kit: '#dc2626', kit2: '#f8fafc', text: '#ffffff', stars: ['Harry Kane', 'Musiala', 'Olise', 'Kimmich', 'Davies'] },
        { id: 'lev', name: 'Bayer Leverkusen', short: 'LEV', ovr: 87, att: 87, mid: 88, def: 85, budget: 130, kit: '#18181b', kit2: '#ef4444', text: '#ffffff', stars: ['Florian Wirtz', 'Grimaldo', 'Frimpong', 'Xhaka', 'Tah'] },
        { id: 'bvb', name: 'B. Dortmund', short: 'BVB', ovr: 85, att: 86, mid: 84, def: 84, budget: 115, kit: '#facc15', kit2: '#111827', text: '#0f172a', stars: ['Guirassy', 'Kobel', 'Adeyemi', 'Schlotterbeck', 'Brandt'] },
        { id: 'rbl', name: 'RB Leipzig', short: 'RBL', ovr: 84, att: 85, mid: 84, def: 83, budget: 110, kit: '#f8fafc', kit2: '#e11d48', text: '#be123c', stars: ['Xavi Simons', 'Openda', 'Šeško', 'Lukeba', 'Raum'] },
        { id: 'stu', name: 'VfB Stuttgart', short: 'STU', ovr: 82, att: 83, mid: 82, def: 81, budget: 75, kit: '#f8fafc', kit2: '#dc2626', text: '#991b1b', stars: ['Stiller', 'Undav', 'Millot', 'Mittelstädt', 'Nübel'] },
        { id: 'sge', name: 'Eintracht', short: 'SGE', ovr: 82, att: 83, mid: 81, def: 81, budget: 78, kit: '#111827', kit2: '#dc2626', text: '#ffffff', stars: ['Ekitike', 'Larsson', 'Koch', 'Theate', 'Trapp'] }
      ]
    },
    {
      id: 'ligue1',
      name: 'Ligue 1 McDonald’s',
      country: 'Francia',
      flag: '🇫🇷',
      accent: '#22c55e',
      clubs: [
        { id: 'psg', name: 'Paris Saint-Germain', short: 'PSG', ovr: 88, att: 89, mid: 88, def: 87, budget: 205, kit: '#1e3a8a', kit2: '#f8fafc', text: '#ffffff', stars: ['Dembélé', 'Vitinha', 'Hakimi', 'Barcola', 'Donnarumma'] },
        { id: 'om', name: 'O. Marsella', short: 'OM', ovr: 83, att: 84, mid: 83, def: 81, budget: 95, kit: '#f8fafc', kit2: '#38bdf8', text: '#0369a1', stars: ['Greenwood', 'Rabiot', 'Højbjerg', 'Balerdi', 'Rulli'] },
        { id: 'asm', name: 'AS Mónaco', short: 'ASM', ovr: 83, att: 83, mid: 84, def: 82, budget: 92, kit: '#ef4444', kit2: '#f8fafc', text: '#ffffff', stars: ['Akliouche', 'Zakaria', 'Golovin', 'Vanderson', 'Ben Seghir'] },
        { id: 'lil', name: 'LOSC Lille', short: 'LIL', ovr: 82, att: 83, mid: 82, def: 82, budget: 80, kit: '#dc2626', kit2: '#1e3a8a', text: '#ffffff', stars: ['Jonathan David', 'Chevalier', 'Zhegrova', 'André', 'Diakité'] },
        { id: 'ol', name: 'O. Lyon', short: 'OL', ovr: 81, att: 82, mid: 81, def: 80, budget: 76, kit: '#f8fafc', kit2: '#1d4ed8', text: '#1e3a8a', stars: ['Cherki', 'Lacazette', 'Tolisso', 'Mikautadze', 'Perri'] },
        { id: 'len', name: 'RC Lens', short: 'LEN', ovr: 80, att: 80, mid: 81, def: 81, budget: 65, kit: '#eab308', kit2: '#dc2626', text: '#991b1b', stars: ['Danso', 'Samba', 'Thomasson', 'Medina', 'Diouf'] }
      ]
    }
  ];

  const ALL_CLUBS = [];
  const CLUB_MAP = {};
  LEAGUES.forEach(lg => {
    lg.clubs.forEach(c => {
      const full = { ...c, leagueId: lg.id, leagueName: lg.name, flag: lg.flag };
      ALL_CLUBS.push(full);
      CLUB_MAP[c.id] = full;
    });
  });

  const STARS_DB = [
    { id: 'r9', name: 'Ronaldo', pos: 'DC', role: 'ATT', ovr: 95, tier: 'icon', nat: '🇧🇷', league: 'ICON', club: 'ICO', color: '#facc15', num: 9, price: 115000, stats: [97,95,84,96,45,79] },
    { id: 'dinho', name: 'Ronaldinho', pos: 'EI', role: 'ATT', ovr: 94, tier: 'icon', nat: '🇧🇷', league: 'ICON', club: 'ICO', color: '#facc15', num: 10, price: 105000, stats: [93,90,92,97,42,80] },
    { id: 'zidane', name: 'Zidane', pos: 'MCO', role: 'MID', ovr: 94, tier: 'icon', nat: '🇫🇷', league: 'ICON', club: 'ICO', color: '#60a5fa', num: 5, price: 100000, stats: [85,91,96,95,75,86] },
    { id: 'maldini', name: 'Maldini', pos: 'DFC', role: 'DEF', ovr: 94, tier: 'icon', nat: '🇮🇹', league: 'ICON', club: 'ICO', color: '#ef4444', num: 3, price: 95000, stats: [86,58,78,74,97,85] },
    { id: 'casillas', name: 'Casillas', pos: 'POR', role: 'GK', ovr: 92, tier: 'icon', nat: '🇪🇸', league: 'ICON', club: 'ICO', color: '#22c55e', num: 1, price: 75000, stats: [93,88,83,95,62,89] },
    { id: 'mbappe', name: 'Mbappé', pos: 'DC', role: 'ATT', ovr: 93, tier: 'toty', nat: '🇫🇷', league: 'LaLiga', club: 'RMA', color: '#f8fafc', num: 9, price: 88000, stats: [98,93,84,94,40,80] },
    { id: 'yamal', name: 'Lamine Yamal', pos: 'ED', role: 'ATT', ovr: 92, tier: 'toty', nat: '🇪🇸', league: 'LaLiga', club: 'FCB', color: '#1d4ed8', num: 19, price: 82000, stats: [93,87,90,96,42,68] },
    { id: 'bellingham', name: 'Bellingham', pos: 'MCO', role: 'MID', ovr: 92, tier: 'toty', nat: '🏴󠁧󠁢󠁥󠁮󠁧󠁿', league: 'LaLiga', club: 'RMA', color: '#f8fafc', num: 5, price: 82000, stats: [85,89,88,92,81,87] },
    { id: 'rodri', name: 'Rodri', pos: 'MCD', role: 'MID', ovr: 92, tier: 'toty', nat: '🇪🇸', league: 'Premier', club: 'MCI', color: '#38bdf8', num: 16, price: 78000, stats: [75,84,92,88,91,89] },
    { id: 'haaland', name: 'Haaland', pos: 'DC', role: 'ATT', ovr: 91, tier: 'special', nat: '🇳🇴', league: 'Premier', club: 'MCI', color: '#38bdf8', num: 9, price: 54000, stats: [89,94,70,82,45,90] },
    { id: 'vini', name: 'Vinícius Jr.', pos: 'EI', role: 'ATT', ovr: 91, tier: 'special', nat: '🇧🇷', league: 'LaLiga', club: 'RMA', color: '#f8fafc', num: 7, price: 55000, stats: [96,86,83,95,32,71] },
    { id: 'kane', name: 'Harry Kane', pos: 'DC', role: 'ATT', ovr: 90, tier: 'special', nat: '🏴󠁧󠁢󠁥󠁮󠁧󠁿', league: 'Bundesliga', club: 'BAY', color: '#dc2626', num: 9, price: 46000, stats: [69,94,85,84,49,83] },
    { id: 'wirtz', name: 'Florian Wirtz', pos: 'MCO', role: 'MID', ovr: 90, tier: 'special', nat: '🇩🇪', league: 'Bundesliga', club: 'LEV', color: '#18181b', num: 10, price: 45000, stats: [84,84,90,93,56,70] },
    { id: 'lautaro', name: 'Lautaro', pos: 'DC', role: 'ATT', ovr: 90, tier: 'special', nat: '🇦🇷', league: 'Serie A', club: 'INT', color: '#1d4ed8', num: 10, price: 44000, stats: [84,90,77,87,54,84] },
    { id: 'pedri', name: 'Pedri', pos: 'MC', role: 'MID', ovr: 90, tier: 'special', nat: '🇪🇸', league: 'LaLiga', club: 'FCB', color: '#1d4ed8', num: 8, price: 44000, stats: [82,78,92,94,76,75] },
    { id: 'musiala', name: 'Musiala', pos: 'MCO', role: 'MID', ovr: 89, tier: 'special', nat: '🇩🇪', league: 'Bundesliga', club: 'BAY', color: '#dc2626', num: 42, price: 39000, stats: [86,83,84,95,62,68] },
    { id: 'dembele', name: 'Dembélé', pos: 'ED', role: 'ATT', ovr: 89, tier: 'special', nat: '🇫🇷', league: 'Ligue 1', club: 'PSG', color: '#1e3a8a', num: 10, price: 40000, stats: [94,83,85,93,38,65] },
    { id: 'saliba', name: 'Saliba', pos: 'DFC', role: 'DEF', ovr: 89, tier: 'special', nat: '🇫🇷', league: 'Premier', club: 'ARS', color: '#ef4444', num: 2, price: 36000, stats: [84,45,74,77,90,86] },
    { id: 'salah', name: 'Salah', pos: 'ED', role: 'ATT', ovr: 89, tier: 'gold', nat: '🇪🇬', league: 'Premier', club: 'LIV', color: '#b91c1c', num: 11, price: 32000, stats: [89,88,84,89,45,76] },
    { id: 'vandijk', name: 'Van Dijk', pos: 'DFC', role: 'DEF', ovr: 89, tier: 'gold', nat: '🇳🇱', league: 'Premier', club: 'LIV', color: '#b91c1c', num: 4, price: 29000, stats: [79,60,72,73,90,87] },
    { id: 'courtois', name: 'Courtois', pos: 'POR', role: 'GK', ovr: 89, tier: 'gold', nat: '🇧🇪', league: 'LaLiga', club: 'RMA', color: '#f8fafc', num: 1, price: 26000, stats: [86,89,76,90,46,88] },
    { id: 'donnarumma', name: 'Donnarumma', pos: 'POR', role: 'GK', ovr: 89, tier: 'gold', nat: '🇮🇹', league: 'Ligue 1', club: 'PSG', color: '#1e3a8a', num: 99, price: 26000, stats: [90,84,74,91,52,87] },
    { id: 'barella', name: 'Barella', pos: 'MC', role: 'MID', ovr: 88, tier: 'gold', nat: '🇮🇹', league: 'Serie A', club: 'INT', color: '#1d4ed8', num: 23, price: 25000, stats: [81,78,86,87,81,79] },
    { id: 'leao', name: 'Rafael Leão', pos: 'EI', role: 'ATT', ovr: 88, tier: 'gold', nat: '🇵🇹', league: 'Serie A', club: 'MIL', color: '#dc2626', num: 10, price: 27000, stats: [94,81,80,89,34,79] },
    { id: 'vitinha', name: 'Vitinha', pos: 'MC', role: 'MID', ovr: 88, tier: 'gold', nat: '🇵🇹', league: 'Ligue 1', club: 'PSG', color: '#1e3a8a', num: 17, price: 25000, stats: [79,80,89,91,77,73] },
    { id: 'hakimi', name: 'Hakimi', pos: 'LD', role: 'DEF', ovr: 88, tier: 'gold', nat: '🇲🇦', league: 'Ligue 1', club: 'PSG', color: '#1e3a8a', num: 2, price: 24000, stats: [94,76,82,84,80,80] },
    { id: 'saka', name: 'Saka', pos: 'ED', role: 'ATT', ovr: 88, tier: 'gold', nat: '🏴󠁧󠁢󠁥󠁮󠁧󠁿', league: 'Premier', club: 'ARS', color: '#ef4444', num: 7, price: 26000, stats: [86,84,85,89,61,74] },
    { id: 'palmer', name: 'Cole Palmer', pos: 'MCO', role: 'MID', ovr: 88, tier: 'gold', nat: '🏴󠁧󠁢󠁥󠁮󠁧󠁿', league: 'Premier', club: 'CHE', color: '#2563eb', num: 20, price: 26000, stats: [84,87,88,89,50,70] },
    { id: 'nico', name: 'Nico Williams', pos: 'EI', role: 'ATT', ovr: 86, tier: 'gold', nat: '🇪🇸', league: 'LaLiga', club: 'ATH', color: '#ef4444', num: 10, price: 18000, stats: [94,78,80,88,41,69] },
    { id: 'theo', name: 'Theo Hernández', pos: 'LI', role: 'DEF', ovr: 87, tier: 'gold', nat: '🇫🇷', league: 'Serie A', club: 'MIL', color: '#dc2626', num: 19, price: 21000, stats: [94,74,78,83,81,88] },
    { id: 'meret', name: 'Meret', pos: 'POR', role: 'GK', ovr: 84, tier: 'gold', nat: '🇮🇹', league: 'Serie A', club: 'NAP', color: '#38bdf8', num: 1, price: 8500, stats: [82,78,68,84,42,77] },
    { id: 'onana', name: 'Onana', pos: 'POR', role: 'GK', ovr: 83, tier: 'gold', nat: '🇨🇲', league: 'Premier', club: 'MUN', color: '#dc2626', num: 24, price: 7200, stats: [84,73,65,83,45,75] },
    { id: 'simon', name: 'Unai Simón', pos: 'POR', role: 'GK', ovr: 83, tier: 'gold', nat: '🇪🇸', league: 'LaLiga', club: 'ATH', color: '#ef4444', num: 1, price: 7000, stats: [80,75,70,85,44,78] },
    { id: 'remiro', name: 'Remiro', pos: 'POR', role: 'GK', ovr: 82, tier: 'gold', nat: '🇪🇸', league: 'LaLiga', club: 'RSO', color: '#2563eb', num: 1, price: 6200, stats: [78,74,66,83,40,77] },
    { id: 'trapp', name: 'Trapp', pos: 'POR', role: 'GK', ovr: 82, tier: 'gold', nat: '🇩🇪', league: 'Bundesliga', club: 'SGE', color: '#111827', num: 1, price: 6100, stats: [79,72,65,82,43,76] },
    { id: 'clauss', name: 'Jonathan Clauss', pos: 'LD', role: 'DEF', ovr: 81, tier: 'gold', nat: '🇫🇷', league: 'Ligue 1', club: 'OM', color: '#f8fafc', num: 7, price: 5400, stats: [85,68,75,78,72,80] },
    { id: 'pavard', name: 'Pavard', pos: 'DFC', role: 'DEF', ovr: 84, tier: 'gold', nat: '🇫🇷', league: 'Serie A', club: 'INT', color: '#1d4ed8', num: 28, price: 7600, stats: [70,55,70,72,86,80] },
    { id: 'bremer', name: 'Bremer', pos: 'DFC', role: 'DEF', ovr: 84, tier: 'gold', nat: '🇧🇷', league: 'Serie A', club: 'JUV', color: '#f8fafc', num: 3, price: 7800, stats: [72,46,64,68,89,82] },
    { id: 'foyth', name: 'Foyth', pos: 'DFC', role: 'DEF', ovr: 80, tier: 'gold', nat: '🇦🇷', league: 'LaLiga', club: 'VIL', color: '#facc15', num: 8, price: 4700, stats: [68,51,67,70,82,78] },
    { id: 'zubimendi', name: 'Zubimendi', pos: 'MCD', role: 'MID', ovr: 84, tier: 'gold', nat: '🇪🇸', league: 'LaLiga', club: 'RSO', color: '#2563eb', num: 4, price: 7600, stats: [67,61,86,80,78,73] },
    { id: 'locatelli', name: 'Locatelli', pos: 'MCD', role: 'MID', ovr: 82, tier: 'gold', nat: '🇮🇹', league: 'Serie A', club: 'JUV', color: '#f8fafc', num: 5, price: 5200, stats: [62,58,82,76,75,72] },
    { id: 'brandtx', name: 'Brandt', pos: 'MCO', role: 'MID', ovr: 83, tier: 'gold', nat: '🇩🇪', league: 'Bundesliga', club: 'BVB', color: '#facc15', num: 10, price: 6500, stats: [78,69,83,85,42,61] },
    { id: 'baena', name: 'Álex Baena', pos: 'MCO', role: 'MID', ovr: 82, tier: 'gold', nat: '🇪🇸', league: 'LaLiga', club: 'VIL', color: '#facc15', num: 16, price: 5700, stats: [79,64,80,86,45,58] },
    { id: 'trossard', name: 'Trossard', pos: 'EI', role: 'ATT', ovr: 83, tier: 'gold', nat: '🇧🇪', league: 'Premier', club: 'ARS', color: '#ef4444', num: 19, price: 6300, stats: [82,76,79,84,39,69] },
    { id: 'greenwood', name: 'Greenwood', pos: 'ED', role: 'ATT', ovr: 81, tier: 'gold', nat: '🇬🇧', league: 'Ligue 1', club: 'OM', color: '#f8fafc', num: 10, price: 4800, stats: [84,75,68,82,35,66] },
    { id: 'david', name: 'Jonathan David', pos: 'DC', role: 'ATT', ovr: 84, tier: 'gold', nat: '🇨🇦', league: 'Ligue 1', club: 'LIL', color: '#dc2626', num: 9, price: 7400, stats: [88,82,70,84,38,79] },
    { id: 'dovbyk', name: 'Dovbyk', pos: 'DC', role: 'ATT', ovr: 82, tier: 'gold', nat: '🇺🇦', league: 'Serie A', club: 'ROM', color: '#991b1b', num: 11, price: 5600, stats: [72,86,61,74,42,84] },
    { id: 'undav', name: 'Undav', pos: 'DC', role: 'ATT', ovr: 80, tier: 'gold', nat: '🇩🇪', league: 'Bundesliga', club: 'STU', color: '#f8fafc', num: 26, price: 4300, stats: [68,82,61,73,36,80] }
  ];

  const PACKS = [
    { id: 'daily_free', name: 'Sobre Diario 5 Ligas', desc: '3 cartas de las 5 grandes ligas; mayoría Oro 80–84 y probabilidad real de sorpresa.', odds: 'Por carta: Oro 90% · Especial 8% · TOTY 1,5% · ICONO 0,5%', price: 0, count: 3, cls: 'pack-free', visBg: 'linear-gradient(155deg,#c8ff00,#22c55e)', visColor: '#070a10', visLabel: 'GRATIS', weights: { gold: 90, special: 8, toty: 1.5, icon: 0.5 } },
    { id: 'gold_premium', name: 'Sobre Oro Champions', desc: '3 cartas Oro y especiales sin garantía de élite; los cracks 88+ son escasos.', odds: 'Por carta: Oro 80% · Especial 16% · TOTY 3% · ICONO 1%', price: 12000, count: 3, cls: 'pack-gold', visBg: 'linear-gradient(155deg,#fae392,#b87e00)', visColor: '#1a1203', visLabel: 'ORO+', weights: { gold: 80, special: 16, toty: 3, icon: 1 } },
    { id: 'mega_promo', name: 'Mega Sobre Europa', desc: '4 cartas con 1 Especial o superior garantizada; las otras 3 siguen las probabilidades normales.', odds: 'Resto: Oro 64% · Especial 26% · TOTY 7% · ICONO 3% · 1 Especial+ garantizada', price: 24000, count: 4, guaranteedSpecial: true, cls: 'pack-mega', visBg: 'linear-gradient(155deg,#c67dff,#4c1d95)', visColor: '#fff', visLabel: 'MEGA', weights: { gold: 64, special: 26, toty: 7, icon: 3 } },
    { id: 'icon_toty', name: 'Sobre Leyendas ICONO', desc: '3 cartas con 1 TOTY o ICONO garantizado; las otras 2 cartas pueden salir Oro.', odds: 'Resto: Oro 45% · Especial 30% · TOTY 17% · ICONO 8% · 1 TOTY/ICONO garantizado', price: 50000, count: 3, guaranteedElite: true, cls: 'pack-icon', visBg: 'linear-gradient(155deg,#1d4ed8,#ffd45c)', visColor: '#fff', visLabel: 'ICON', weights: { gold: 45, special: 30, toty: 17, icon: 8 } }
  ];

  function hexToRgb(hex) {
    const clean = (hex || '#ffffff').replace('#', '');
    const n = parseInt(clean.length === 3 ? clean.split('').map(x => x + x).join('') : clean, 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }

  function colorDistance(hexA, hexB) {
    const a = hexToRgb(hexA);
    const b = hexToRgb(hexB);
    return Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
  }

  function pickContrastingAwayKit(homeClub, awayClub) {
    if (colorDistance(homeClub.kit, awayClub.kit) >= 115) return awayClub.kit;
    if (awayClub.kit2 && colorDistance(homeClub.kit, awayClub.kit2) >= 115) return awayClub.kit2;
    const fallbacks = ['#f43f5e', '#38bdf8', '#facc15', '#111827', '#f8fafc'];
    for (const c of fallbacks) {
      if (colorDistance(homeClub.kit, c) >= 140) return c;
    }
    return '#f43f5e';
  }

  function createLeagueTable(leagueId) {
    const lg = LEAGUES.find(l => l.id === leagueId) || LEAGUES[0];
    return lg.clubs.map(c => ({
      clubId: c.id,
      name: c.name,
      short: c.short,
      kit: c.kit,
      text: c.text,
      ovr: c.ovr,
      pj: 0, pg: 0, pe: 0, pp: 0, gf: 0, gc: 0, pts: 0
    }));
  }

  function sortLeagueTable(table) {
    return [...table].sort((a, b) =>
      (b.pts - a.pts) || ((b.gf - b.gc) - (a.gf - a.gc)) || (b.gf - a.gf) || (b.ovr - a.ovr)
    );
  }

  function createChampionsBracket(userClubId) {
    const elitePool = ['rma', 'fcb', 'mci', 'ars', 'liv', 'bay', 'int', 'psg', 'lev', 'atm', 'mil', 'bvb'];
    const teams = [userClubId];
    for (const id of elitePool) {
      if (teams.length >= 8) break;
      if (!teams.includes(id)) teams.push(id);
    }
    for (let i = teams.length - 1; i > 1; i--) {
      const j = 1 + Math.floor(Math.random() * i);
      [teams[i], teams[j]] = [teams[j], teams[i]];
    }
    return {
      round: 0,
      rounds: [
        [
          { home: teams[0], away: teams[1], hScore: null, aScore: null },
          { home: teams[2], away: teams[3], hScore: null, aScore: null },
          { home: teams[4], away: teams[5], hScore: null, aScore: null },
          { home: teams[6], away: teams[7], hScore: null, aScore: null }
        ],
        [],
        []
      ],
      champion: null,
      userEliminated: false
    };
  }

  const FORMATIONS = [
    {
      id: '1-2-1',
      name: '1-2-1 Rombo',
      desc: 'Equilibrada: 1 defensa, 2 interiores y 1 punta',
      slots: [
        { role: 'GK',  pos: 'POR', hx: -24.6, hz: 0,    px: 50, py: 88 },
        { role: 'DEF', pos: 'DFC', hx: -14.2, hz: 0,    px: 50, py: 68 },
        { role: 'MID', pos: 'MI',  hx: -5.2,  hz: -7.2, px: 22, py: 44 },
        { role: 'MID', pos: 'MD',  hx: -5.2,  hz: 7.2,  px: 78, py: 44 },
        { role: 'ATT', pos: 'DC',  hx: -1.8,  hz: 0,    px: 50, py: 20 }
      ]
    },
    {
      id: '2-1-1',
      name: '2-1-1 Sólida',
      desc: 'Dos centrales firmes, pivote y delantero',
      slots: [
        { role: 'GK',  pos: 'POR', hx: -24.6, hz: 0,    px: 50, py: 88 },
        { role: 'DEF', pos: 'DFI', hx: -14.6, hz: -5.6, px: 28, py: 68 },
        { role: 'DEF', pos: 'DFD', hx: -14.6, hz: 5.6,  px: 72, py: 68 },
        { role: 'MID', pos: 'MC',  hx: -6.0,  hz: 0,    px: 50, py: 45 },
        { role: 'ATT', pos: 'DC',  hx: -1.6,  hz: 0,    px: 50, py: 20 }
      ]
    },
    {
      id: '1-1-2',
      name: '1-1-2 Ofensiva',
      desc: 'Doble punta para atacar con más pegada',
      slots: [
        { role: 'GK',  pos: 'POR', hx: -24.6, hz: 0,    px: 50, py: 88 },
        { role: 'DEF', pos: 'DFC', hx: -14.8, hz: 0,    px: 50, py: 70 },
        { role: 'MID', pos: 'MCO', hx: -6.8,  hz: 0,    px: 50, py: 48 },
        { role: 'ATT', pos: 'EI',  hx: -2.2,  hz: -5.8, px: 28, py: 22 },
        { role: 'ATT', pos: 'ED',  hx: -2.2,  hz: 5.8,  px: 72, py: 22 }
      ]
    },
    {
      id: '2-2',
      name: '2-2 Presión',
      desc: 'Bloque cuadrado con bandas muy abiertas',
      slots: [
        { role: 'GK',  pos: 'POR', hx: -24.6, hz: 0,    px: 50, py: 88 },
        { role: 'DEF', pos: 'LI',  hx: -13.5, hz: -6.6, px: 24, py: 64 },
        { role: 'DEF', pos: 'LD',  hx: -13.5, hz: 6.6,  px: 76, py: 64 },
        { role: 'ATT', pos: 'DLI', hx: -2.5,  hz: -6.2, px: 26, py: 26 },
        { role: 'ATT', pos: 'DLD', hx: -2.5,  hz: 6.2,  px: 74, py: 26 }
      ]
    }
  ];

  const FORMATION_MAP = Object.fromEntries(FORMATIONS.map(f => [f.id, f]));

  const TACTICS = [
    { id: 'balanced', name: 'Equilibrada', shift: 0,    press: 1.0,  desc: 'Balance ataque y defensa' },
    { id: 'attack',   name: 'Ofensiva',    shift: 4.2,  press: 1.15, desc: 'Líneas adelantadas y presión alta' },
    { id: 'defense',  name: 'Defensiva',   shift: -4.2, press: 0.88, desc: 'Bloque bajo y contragolpe rápido' }
  ];

  const GK_NAME_HINTS = /courtois|oblak|simón|remiro|nyland|alisson|onana|martínez|maignan|svilar|kobel|nübel|trapp|donnarumma|rulli|chevalier|perri|samba|casillas|meret/i;
  const DEF_NAME_HINTS = /cubarsí|vivian|foyth|bartra|badé|gvardiol|saliba|gabriel|van dijk|james|lisandro|porro|romero|botman|torres|bastoni|hernández|bremer|cambiaso|buongiorno|scalvini|mancini|davies|grimaldo|frimpong|tah|schlotterbeck|lukeba|raum|mittelstädt|koch|theate|hakimi|balerdi|vanderson|diakité|danso|medina|maldini|pavard|clauss/i;
  const BENCH_POOL_BY_LEAGUE = {
    laliga:     [{ name: 'G. Silva', pos: 'DFC', role: 'DEF', num: 15 }, { name: 'M. Llorente', pos: 'MC', role: 'MID', num: 14 }, { name: 'R. Navarro', pos: 'DC', role: 'ATT', num: 18 }],
    premier:    [{ name: 'J. Stones', pos: 'DFC', role: 'DEF', num: 5 },  { name: 'C. Gallagher', pos: 'MC', role: 'MID', num: 16 }, { name: 'E. Eze', pos: 'EI', role: 'ATT', num: 20 }],
    seriea:     [{ name: 'F. Dimarco', pos: 'LI', role: 'DEF', num: 32 }, { name: 'S. Ricci', pos: 'MC', role: 'MID', num: 14 },     { name: 'M. Kean', pos: 'DC', role: 'ATT', num: 19 }],
    bundesliga: [{ name: 'N. Süle', pos: 'DFC', role: 'DEF', num: 15 },   { name: 'L. Goretzka', pos: 'MC', role: 'MID', num: 8 },   { name: 'M. Beier', pos: 'DC', role: 'ATT', num: 17 }],
    ligue1:     [{ name: 'L. Hernández', pos: 'DFC', role: 'DEF', num: 21 }, { name: 'W. Zaïre-Emery', pos: 'MC', role: 'MID', num: 33 }, { name: 'B. Embolo', pos: 'DC', role: 'ATT', num: 18 }]
  };

  function getClubRoster(clubId) {
    const c = CLUB_MAP[clubId] || ALL_CLUBS[0];
    const baseOvr = c.ovr || 82;
    const stars = [...(c.stars || [])];
    // Detect if a goalkeeper name is already in stars; place GK first for slot 0
    let gkIdx = stars.findIndex(n => GK_NAME_HINTS.test(n));
    let gkName;
    if (gkIdx >= 0) {
      gkName = stars.splice(gkIdx, 1)[0];
    } else {
      gkName = `POR ${c.short}`;
    }
    // Order outfield stars: DEF first, then MID/ATT
    const outfield = stars.map((name, i) => {
      const isDef = DEF_NAME_HINTS.test(name);
      return {
        id: `${c.id}_s${i}`,
        name,
        role: isDef ? 'DEF' : (i === 0 ? 'ATT' : (i === 1 ? 'MID' : 'ATT')),
        pos: isDef ? 'DFC' : (i === 0 ? 'DC' : (i === 1 ? 'MC' : (i === 2 ? 'ED' : 'EI'))),
        ovr: Math.min(96, baseOvr + (i === 0 ? 2 : i === 1 ? 1 : 0)),
        num: [9, 10, 8, 7, 11, 4][i % 6]
      };
    });
    // Ensure at least 4 outfield starters
    const benchTemplates = BENCH_POOL_BY_LEAGUE[c.leagueId] || BENCH_POOL_BY_LEAGUE.laliga;
    const extras = benchTemplates.map((b, i) => ({
      id: `${c.id}_b${i}`,
      name: b.name,
      role: b.role,
      pos: b.pos,
      ovr: Math.max(74, baseOvr - 4 - i),
      num: b.num
    }));
    // Put a DEF in slot 1 if available
    const defIdx = outfield.findIndex(p => p.role === 'DEF');
    if (defIdx > 0) {
      const [defP] = outfield.splice(defIdx, 1);
      outfield.unshift(defP);
    }
    const gkPlayer = { id: `${c.id}_gk`, name: gkName, role: 'GK', pos: 'POR', ovr: Math.max(76, baseOvr - 1), num: 1 };
    const combined = [gkPlayer, ...outfield, ...extras];
    // Ensure unique names and exactly 8 players (5 starters + 3 bench)
    const seen = new Set();
    const unique = [];
    for (const pl of combined) {
      if (!seen.has(pl.name)) {
        seen.add(pl.name);
        unique.push(pl);
      }
      if (unique.length >= 8) break;
    }
    while (unique.length < 8) {
      const n = unique.length;
      unique.push({ id: `${c.id}_x${n}`, name: `Cantera ${c.short} ${n}`, role: 'MID', pos: 'MC', ovr: Math.max(72, baseOvr - 6), num: 20 + n });
    }
    return unique;
  }

  return {
    LEAGUES,
    ALL_CLUBS,
    CLUB_MAP,
    STARS_DB,
    STAR_MAP: Object.fromEntries(STARS_DB.map(s => [s.id, s])),
    PACKS,
    FORMATIONS,
    FORMATION_MAP,
    TACTICS,
    getClubRoster,
    pickContrastingAwayKit,
    createLeagueTable,
    sortLeagueTable,
    createChampionsBracket
  };
})();
