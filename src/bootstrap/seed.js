'use strict'

const { enrichGamePayloadsWithSteam } = require('./steam-store')

const img = {
	warHeader: 'https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/236390/cab234fd4c0ae2f049e34e7bcb2393679b02bf91/header.jpg',
	warCover: 'https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/236390/3145f7e646dd2d051e55bdd34f48bce29d5c2b81/library_capsule.jpg',
	warHero: 'https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/236390/1fbdb7b4bd72aeb3f63bab4e334c199892335e66/library_hero.jpg',
	csHeader: 'https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/730/capsule_616x353.jpg',
	csCover: 'https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/730/library_600x900.jpg',
	csHero: 'https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/730/library_hero_2x.jpg',
	pubgHeader: 'https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/578080/3c8895a8ff87fb18d50ff17842511514d4200437/capsule_616x353.jpg',
	pubgCover: 'https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/578080/36a1a274b3a7870e475ea1e110e58db8a0803c41/library_600x900.jpg',
	pubgHero: 'https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/578080/a14b88ee69f55d5354d3efc1f725eddf40650869/library_hero_2x.jpg',
	ghostHeader: 'https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/739630/ca34091f988664f15ce31b912c210715add2766b/capsule_616x353.jpg',
	ghostCover: 'https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/739630/0b19136b9e98752001bb4c3ba8936774ac8ac7a7/library_capsule.jpg',
	eldenHeader: 'https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/1245620/header.jpg',
	eldenCover: 'https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/1245620/library_600x900.jpg',
	eldenHero: 'https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/1245620/library_hero.jpg',
	cyberHeader: 'https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/1091500/header.jpg',
	cyberCover: 'https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/1091500/library_600x900.jpg',
	cyberHero: 'https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/1091500/library_hero.jpg',
	bgHeader: 'https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/1086940/header.jpg',
	bgCover: 'https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/1086940/library_600x900.jpg',
	bgHero: 'https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/1086940/library_hero.jpg',
	stardewHeader: 'https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/413150/header.jpg',
	stardewCover: 'https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/413150/library_600x900.jpg',
	stardewHero: 'https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/413150/library_hero.jpg',
}

const systemRequirementsHtml = `
<ul>
  <strong>Минимальные:</strong><br>
  <ul class="bb_ul">
    <li>64-разрядные процессор и операционная система<br></li>
    <li><strong>ОС:</strong> Windows 10 (x64) - Windows 11 (x64)<br></li>
    <li><strong>Процессор:</strong> Intel Core i5-2310<br></li>
    <li><strong>Оперативная память:</strong> 6 GB ОЗУ<br></li>
    <li><strong>Видеокарта:</strong> Geforce GTS 450 or equivalent or better<br></li>
    <li><strong>DirectX:</strong> версии 11<br></li>
    <li><strong>Место на диске:</strong> 2 GB</li>
  </ul>
</ul>
<ul>
  <strong>Рекомендованные:</strong><br>
  <ul class="bb_ul">
    <li>64-разрядные процессор и операционная система<br></li>
    <li><strong>ОС:</strong> Windows 10 (x64) - Windows 11 (x64)<br></li>
    <li><strong>Процессор:</strong> Intel Core i5 4th Generation and above<br></li>
    <li><strong>Оперативная память:</strong> 8 GB ОЗУ<br></li>
    <li><strong>Видеокарта:</strong> Geforce GTX 600 Series or equivalent or better<br></li>
    <li><strong>DirectX:</strong> версии 11<br></li>
    <li><strong>Место на диске:</strong> 2 GB</li>
  </ul>
</ul>`

async function upsert(strapi, uid, slug, data) {
	const existing = await strapi.db.query(uid).findOne({ where: { slug } })
	if (existing) {
		return strapi.db.query(uid).update({ where: { id: existing.id }, data })
	}
	return strapi.db.query(uid).create({ data: { ...data, slug } })
}

async function seedUser(strapi, games) {
	const email = process.env.SEED_TEST_USER_EMAIL
	const password = process.env.SEED_TEST_USER_PASSWORD
	if (!email || !password) return
	const existing = await strapi.db.query('plugin::users-permissions.user').findOne({ where: { email } })
	if (existing) return
	const role = await strapi.db.query('plugin::users-permissions.role').findOne({ where: { type: 'authenticated' } })
	const user = await strapi.plugin('users-permissions').service('user').add({
		username: 'demo-player',
		email,
		password,
		confirmed: true,
		blocked: false,
		provider: 'local',
		role: role.id,
		steamTradeLink: 'https://steamcommunity.com/tradeoffer/new/?partner=000000&token=demo',
	})
	await strapi.db.query('plugin::users-permissions.user').update({
		where: { id: user.id },
		data: {
			favoriteGames: games.slice(0, 2).map((game) => game.id),
			cart: games.slice(2, 3).map((game) => game.id),
		},
	})
}

module.exports = async function seed(strapi) {
	const genreData = [
		['Шутер', 'shooter'],
		['Гонки', 'racing'],
		['Симулятор', 'simulator'],
		['Приключения', 'adventure'],
		['Хоррор', 'horror'],
		['Стратегия', 'strategy'],
		['RPG', 'rpg'],
		['Экшен', 'action'],
		['Инди', 'indie'],
		['Спорт', 'sports'],
		['Выживание', 'survival'],
		['Кооператив', 'co-op'],
	]
	const tagData = [
		['Онлайн', 'online'],
		['Кооператив', 'coop'],
		['Военная техника', 'military'],
		['Соревновательная', 'competitive'],
		['Открытый мир', 'open-world'],
		['Сюжетная', 'story-rich'],
	]
	const platformData = [
		['Windows', 'windows'],
		['macOS', 'macos'],
		['Linux', 'linux'],
		['Steam Deck', 'steam-deck'],
	]

	const genres = {}
	for (const [title, slug] of genreData) genres[slug] = await upsert(strapi, 'api::genre.genre', slug, { title, slug })

	const tags = {}
	for (const [title, slug] of tagData) tags[slug] = await upsert(strapi, 'api::tag.tag', slug, { title, slug })

	const platforms = {}
	for (const [title, slug] of platformData) platforms[slug] = await upsert(strapi, 'api::platform.platform', slug, { title, slug })

	const developerData = [
		['Gaijin Entertainment', 'gaijin-entertainment'],
		['Valve', 'valve'],
		['KRAFTON', 'krafton'],
		['FromSoftware', 'fromsoftware'],
		['CD PROJEKT RED', 'cd-projekt-red'],
		['Larian Studios', 'larian-studios'],
		['ConcernedApe', 'concernedape'],
		['Kinetic Games', 'kinetic-games'],
		['id Software', 'id-software'],
		['Ubisoft Montreal', 'ubisoft-montreal'],
		['Playground Games', 'playground-games'],
	]
	const publisherData = [
		['Gaijin Network', 'gaijin-network'],
		['Valve', 'valve'],
		['KRAFTON', 'krafton'],
		['Bandai Namco Entertainment', 'bandai-namco-entertainment'],
		['CD PROJEKT RED', 'cd-projekt-red'],
		['Larian Studios', 'larian-studios'],
		['ConcernedApe', 'concernedape'],
		['Kinetic Games', 'kinetic-games'],
		['Bethesda Softworks', 'bethesda-softworks'],
		['Ubisoft', 'ubisoft'],
		['Xbox Game Studios', 'xbox-game-studios'],
	]

	const developers = {}
	for (const [name, slug] of developerData) {
		developers[slug] = await upsert(strapi, 'api::developer.developer', slug, {
			name,
			title: name,
			slug,
			description: `${name} - разработчик игр и игровых сервисов.`,
		})
	}

	const publishers = {}
	for (const [name, slug] of publisherData) {
		publishers[slug] = await upsert(strapi, 'api::publisher.publisher', slug, {
			name,
			title: name,
			slug,
			description: `${name} - издатель игр для PC и консолей.`,
		})
	}

	const series = {}
	for (const item of [
		['Tactical Online', 'tactical-online', 'Онлайн-проекты с командной игрой и соревновательным фокусом.'],
		['Soulsborne', 'soulsborne', 'Темное фэнтези, сложные боссы и исследование мира.'],
		['Night City', 'night-city', 'Киберпанк, сюжетные дополнения и большие издания.'],
		['Forgotten Realms', 'forgotten-realms', 'RPG-приключения во вселенной Forgotten Realms.'],
	]) {
		series[item[1]] = await upsert(strapi, 'api::game-series.game-serie', item[1], {
			title: item[0],
			slug: item[1],
			description: item[2],
		})
	}

	const gamePayloads = [
		{
			title: 'War Thunder',
			slug: 'war-thunder',
			shortDescription: 'Масштабная онлайн-игра о боевой технике XX и XXI века.',
			description: '<h2>Об игре</h2><p>Авиация, бронетехника и флот сражаются вместе в больших онлайн-боях.</p>',
			price: 4599,
			oldPrice: 5120,
			discountPercent: 10,
			releaseDate: '2018-04-23',
			steamUrl: 'https://store.steampowered.com/app/236390/War_Thunder/',
			steamAppId: '236390',
			headerImageUrl: img.warHeader,
			coverImageUrl: img.warCover,
			topImgParalaxBlockImageUrl: img.warHero,
			screenshotsUrls: [img.warHero, img.warHeader, img.warCover],
			trailerUrl: 'https://video.fastly.steamstatic.com/store_trailers/236390/226765004/ab756bab6473a9a59e9bf6b1c0701649a5d9ed8a/1773737099/microtrailer.mp4',
			genres: [genres.shooter.id, genres.simulator.id, genres.action.id],
			tags: [tags.online.id, tags.military.id],
			platforms: [platforms.windows.id, platforms.macos.id, platforms.linux.id],
			developer: developers['gaijin-entertainment'].id,
			publisher: publishers['gaijin-network'].id,
			series: series['tactical-online'].id,
			rating: 4.7,
			isDiscounted: true,
			isFeatured: true,
			status: 'ourChoice',
			systemRequirements: systemRequirementsHtml,
			languageSupport: { interface: ['ru', 'en'], subtitles: ['ru', 'en'] },
		},
		{
			title: 'Counter-Strike 2',
			slug: 'counter-strike-2',
			shortDescription: 'Тактический соревновательный шутер нового поколения.',
			description: '<h2>Об игре</h2><p>Классический командный FPS с обновленной графикой и сетевой моделью.</p>',
			price: 679,
			oldPrice: 800,
			discountPercent: 15,
			releaseDate: '2023-09-27',
			steamUrl: 'https://store.steampowered.com/app/730/CounterStrike_2/',
			steamAppId: '730',
			headerImageUrl: img.csHeader,
			coverImageUrl: img.csCover,
			topImgParalaxBlockImageUrl: img.csHero,
			screenshotsUrls: [img.csHero, img.csHeader],
			trailerUrl: 'https://video.fastly.steamstatic.com/store_trailers/730/608984/a3ae9d5b8de21282056059ca5e851a063a253a55/1748810722/microtrailer.mp4',
			genres: [genres.shooter.id, genres.action.id],
			tags: [tags.online.id, tags.competitive.id],
			platforms: [platforms.windows.id, platforms.linux.id],
			developer: developers.valve.id,
			publisher: publishers.valve.id,
			series: series['tactical-online'].id,
			rating: 4.6,
			isDiscounted: true,
			isFeatured: true,
			status: 'new',
			systemRequirements: { minimum: 'Windows 10, 8 GB RAM', recommended: 'Windows 11, 16 GB RAM' },
		},
		{
			title: 'PUBG: Battlegrounds',
			slug: 'pubg-battlegrounds',
			shortDescription: 'Королевская битва с большими картами и напряженным финалом.',
			description: '<h2>Об игре</h2><p>Высаживайтесь, ищите снаряжение и оставайтесь последним выжившим.</p>',
			price: 120,
			oldPrice: 350,
			discountPercent: 66,
			releaseDate: '2017-12-21',
			steamUrl: 'https://store.steampowered.com/app/578080/PUBG_BATTLEGROUNDS/',
			steamAppId: '578080',
			headerImageUrl: img.pubgHeader,
			coverImageUrl: img.pubgCover,
			topImgParalaxBlockImageUrl: img.pubgHero,
			screenshotsUrls: [img.pubgHero, img.pubgHeader],
			genres: [genres.shooter.id, genres.survival.id],
			tags: [tags.online.id, tags.competitive.id],
			platforms: [platforms.windows.id],
			developer: developers.krafton.id,
			publisher: publishers.krafton.id,
			series: series['tactical-online'].id,
			rating: 4.2,
			isDiscounted: true,
			isFeatured: true,
			status: 'expected',
			systemRequirements: { minimum: 'Windows 10, 8 GB RAM' },
		},
		{
			title: 'Phasmophobia',
			slug: 'ghosts',
			shortDescription: 'Co-op horror investigation with ghosts, evidence and risky contracts.',
			description: '<h2>About the game</h2><p>Investigate haunted locations, collect evidence and leave before the hunt catches you.</p>',
			price: 899,
			oldPrice: 1299,
			discountPercent: 31,
			releaseDate: '2020-09-18',
			steamUrl: 'https://store.steampowered.com/app/739630/Phasmophobia/',
			steamAppId: '739630',
			headerImageUrl: img.ghostHeader,
			coverImageUrl: img.ghostCover,
			topImgParalaxBlockImageUrl: img.ghostHeader,
			screenshotsUrls: [img.ghostHeader, img.ghostCover],
			genres: [genres.horror.id, genres['co-op'].id],
			tags: [tags.coop.id, tags.online.id],
			platforms: [platforms.windows.id],
			developer: developers['kinetic-games'].id,
			publisher: publishers['kinetic-games'].id,
			rating: 4.4,
			isDiscounted: true,
			isFeatured: false,
			status: 'new',
			systemRequirements: { minimum: 'Windows 10, 8 GB RAM' },
		},
		{
			title: 'ELDEN RING',
			slug: 'elden-ring',
			shortDescription: 'Темное фэнтези с открытым миром и сложными сражениями.',
			description: '<h2>Об игре</h2><p>Путешествие по Междуземью, боссы и множество билдов.</p>',
			price: 3999,
			oldPrice: 4999,
			discountPercent: 20,
			releaseDate: '2022-02-25',
			steamUrl: 'https://store.steampowered.com/app/1245620/ELDEN_RING/',
			steamAppId: '1245620',
			headerImageUrl: img.eldenHeader,
			coverImageUrl: img.eldenCover,
			topImgParalaxBlockImageUrl: img.eldenHero,
			screenshotsUrls: [img.eldenHero, img.eldenHeader],
			genres: [genres.rpg.id, genres.action.id, genres.adventure.id],
			tags: [tags['open-world'].id, tags['story-rich'].id],
			platforms: [platforms.windows.id],
			developer: developers.fromsoftware.id,
			publisher: publishers['bandai-namco-entertainment'].id,
			series: series.soulsborne.id,
			rating: 4.9,
			isDiscounted: true,
			isFeatured: true,
			status: 'ourChoice',
			systemRequirements: { minimum: { ОС: 'Windows 10', Процессор: 'Intel Core i5-8400', Память: '12 GB' } },
		},
		{
			title: 'Cyberpunk 2077',
			slug: 'cyberpunk-2077',
			shortDescription: 'Открытый мир Night City, сюжетные ветки и киберимпланты.',
			description: '<h2>Об игре</h2><p>Экшен-RPG о наемнике V в городе будущего.</p>',
			price: 2499,
			oldPrice: 3499,
			discountPercent: 29,
			releaseDate: '2020-12-10',
			steamUrl: 'https://store.steampowered.com/app/1091500/Cyberpunk_2077/',
			steamAppId: '1091500',
			headerImageUrl: img.cyberHeader,
			coverImageUrl: img.cyberCover,
			topImgParalaxBlockImageUrl: img.cyberHero,
			screenshotsUrls: [img.cyberHero, img.cyberHeader],
			genres: [genres.rpg.id, genres.action.id],
			tags: [tags['open-world'].id, tags['story-rich'].id],
			platforms: [platforms.windows.id],
			developer: developers['cd-projekt-red'].id,
			publisher: publishers['cd-projekt-red'].id,
			series: series['night-city'].id,
			rating: 4.5,
			isDiscounted: true,
			isFeatured: false,
			status: 'new',
			systemRequirements: { minimum: 'Windows 10, Core i7-6700, 12 GB RAM', recommended: 'Windows 11, RTX 2060, 16 GB RAM' },
		},
		{
			title: "Baldur's Gate 3",
			slug: 'baldurs-gate-3',
			shortDescription: 'Партийная RPG с глубокими решениями и кооперативом.',
			description: '<h2>Об игре</h2><p>Соберите отряд и пройдите кампанию в Forgotten Realms.</p>',
			price: 2999,
			oldPrice: 0,
			discountPercent: 0,
			releaseDate: '2023-08-03',
			steamUrl: 'https://store.steampowered.com/app/1086940/Baldurs_Gate_3/',
			steamAppId: '1086940',
			headerImageUrl: img.bgHeader,
			coverImageUrl: img.bgCover,
			topImgParalaxBlockImageUrl: img.bgHero,
			screenshotsUrls: [img.bgHero, img.bgHeader],
			genres: [genres.rpg.id, genres.strategy.id, genres.adventure.id],
			tags: [tags.coop.id, tags['story-rich'].id],
			platforms: [platforms.windows.id, platforms.macos.id],
			developer: developers['larian-studios'].id,
			publisher: publishers['larian-studios'].id,
			series: series['forgotten-realms'].id,
			rating: 4.9,
			isDiscounted: false,
			isFeatured: false,
			status: 'new',
			systemRequirements: { minimum: 'Windows 10, 8 GB RAM', recommended: 'Windows 10, 16 GB RAM' },
		},
		{
			title: 'Stardew Valley',
			slug: 'stardew-valley',
			shortDescription: 'Ферма, друзья, рыбалка и спокойное развитие поселения.',
			description: '<h2>Об игре</h2><p>Инди-симулятор фермы с кооперативом и уютным темпом.</p>',
			price: 499,
			oldPrice: 899,
			discountPercent: 44,
			releaseDate: '2016-02-26',
			steamUrl: 'https://store.steampowered.com/app/413150/Stardew_Valley/',
			steamAppId: '413150',
			headerImageUrl: img.stardewHeader,
			coverImageUrl: img.stardewCover,
			topImgParalaxBlockImageUrl: img.stardewHero,
			screenshotsUrls: [img.stardewHero, img.stardewHeader],
			genres: [genres.indie.id, genres.simulator.id, genres.adventure.id],
			tags: [tags.coop.id],
			platforms: [platforms.windows.id, platforms.macos.id, platforms.linux.id],
			developer: developers.concernedape.id,
			publisher: publishers.concernedape.id,
			rating: 4.8,
			isDiscounted: true,
			isFeatured: false,
			status: 'new',
			systemRequirements: { minimum: 'Windows Vista or greater, 2 GB RAM' },
		},
	]

	const games = []
	for (const payload of await enrichGamePayloadsWithSteam(gamePayloads, strapi)) {
		games.push(await upsert(strapi, 'api::game.game', payload.slug, { ...payload, publishedAt: new Date() }))
	}

	const bySlug = Object.fromEntries(games.map((game) => [game.slug, game]))
	const childPayloads = [
		['api::dlc.dlc', 'shadow-of-the-erdtree', {
			title: 'Shadow of the Erdtree',
			description: 'Большое сюжетное дополнение для ELDEN RING.',
			price: 1899,
			oldPrice: 2499,
			discountPercent: 24,
			imageUrl: img.eldenHeader,
			steamUrl: 'https://store.steampowered.com/app/2778580/ELDEN_RING_SHADOW_OF_THE_ERDTREE/',
			game: bySlug['elden-ring'].id,
			publishedAt: new Date(),
		}],
		['api::dlc.dlc', 'phantom-liberty', {
			title: 'Phantom Liberty',
			description: 'Шпионский триллер в новом районе Night City.',
			price: 1599,
			oldPrice: 1999,
			discountPercent: 20,
			imageUrl: img.cyberHeader,
			steamUrl: 'https://store.steampowered.com/app/2138330/Cyberpunk_2077_Phantom_Liberty/',
			game: bySlug['cyberpunk-2077'].id,
			publishedAt: new Date(),
		}],
		['api::dlc.dlc', 'war-thunder-premium-pack', {
			title: 'War Thunder Premium Pack',
			description: 'Набор премиум-техники и бонусов для старта.',
			price: 999,
			oldPrice: 1299,
			discountPercent: 23,
			imageUrl: img.warHeader,
			steamUrl: 'https://store.steampowered.com/app/236390/War_Thunder/',
			game: bySlug['war-thunder'].id,
			publishedAt: new Date(),
		}],
		['api::edition.edition', 'cyberpunk-2077-ultimate-edition', {
			title: 'Cyberpunk 2077 Ultimate Edition',
			description: 'Базовая игра и Phantom Liberty.',
			price: 3599,
			oldPrice: 4499,
			discountPercent: 20,
			imageUrl: img.cyberCover,
			steamUrl: 'https://store.steampowered.com/app/1091500/Cyberpunk_2077/',
			includedItems: ['Cyberpunk 2077', 'Phantom Liberty'],
			game: bySlug['cyberpunk-2077'].id,
			publishedAt: new Date(),
		}],
		['api::edition.edition', 'elden-ring-deluxe-edition', {
			title: 'ELDEN RING Deluxe Edition',
			description: 'Игра, цифровой артбук и саундтрек.',
			price: 4699,
			oldPrice: 5799,
			discountPercent: 19,
			imageUrl: img.eldenCover,
			steamUrl: 'https://store.steampowered.com/app/1245620/ELDEN_RING/',
			includedItems: ['ELDEN RING', 'Digital Artbook', 'Soundtrack'],
			game: bySlug['elden-ring'].id,
			publishedAt: new Date(),
		}],
		['api::edition.edition', 'baldurs-gate-3-digital-deluxe', {
			title: "Baldur's Gate 3 Digital Deluxe",
			description: 'Игра и цифровые бонусы Deluxe Edition.',
			price: 3599,
			oldPrice: 3999,
			discountPercent: 10,
			imageUrl: img.bgCover,
			steamUrl: 'https://store.steampowered.com/app/1086940/Baldurs_Gate_3/',
			includedItems: ["Baldur's Gate 3", 'Digital Deluxe DLC'],
			game: bySlug['baldurs-gate-3'].id,
			publishedAt: new Date(),
		}],
	]

	for (const [uid, slug, data] of childPayloads) await upsert(strapi, uid, slug, { ...data, slug })

	await seedUser(strapi, games)
}
