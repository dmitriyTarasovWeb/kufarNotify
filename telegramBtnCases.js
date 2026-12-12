const { KUFAR_TAXONOMY_IDS } = require('./constants');

const {
    categoriesButtons,
    subCategoryBtn_1000,
    subCategoryBtn_2000,
    subCategoryBtn_3000,
    subCategoryBtn_4000,
    subCategoryBtn_5000,
    subCategoryBtn_6000,
    subCategoryBtn_7000,
    subCategoryBtn_8000,
    subCategoryBtn_9000,
    subCategoryBtn_10000,
    subCategoryBtn_11000,
    subCategoryBtn_12000,
    subCategoryBtn_13000,
    subCategoryBtn_14000,
    subCategoryBtn_15000,
    subCategoryBtn_16000,
    subCategoryBtn_17000,
    subCategoryBtn_18000,
    subCategoryBtn_19000,
    subCategoryBtn_20000,
    subCategoryBtn_21000,

    statesOpts,
    statesButtons,
    subTownBtn_Minsk,
    subTownBtn_Brestskaya,
    subTownBtn_Gomelskaya,
    subTownBtn_Grodnenskaya,
    subTownBtn_Mogilevskaya,
    subTownBtn_Minskaya,
    subTownBtn_Vitebskaya
} = require('./telegramBtn.js');




const categoriesSwitch = (action, objectLink)=>{

    switch (action) {
        case 'c___Недвижимость':
            objectLink.category = KUFAR_TAXONOMY_IDS.ID_1000; objectLink.subCategory = ""; objectLink.categoryTxt = "Недвижимость";
            return ["<i>Выберите подкатегорию</i> - <b>Недвижимость:</b>", subCategoryBtn_1000]
        case 'c___Авто и запчасти':
            objectLink.category = KUFAR_TAXONOMY_IDS.ID_2000; objectLink.subCategory = ""; objectLink.categoryTxt = "Авто и запчасти";
            return ["<i>Выберите подкатегорию</i> - <b>Авто и запчасти:</b>", subCategoryBtn_2000]
        case 'c___Бытовая техника':
            objectLink.category = KUFAR_TAXONOMY_IDS.ID_15000; objectLink.subCategory = ""; objectLink.categoryTxt = "Бытовая техника";
            return ["<i>Выберите подкатегорию</i> - <b>Бытовая техника:</b>", subCategoryBtn_15000]
        case 'c___Компьютерная техника':
            objectLink.category = KUFAR_TAXONOMY_IDS.ID_16000; objectLink.subCategory = ""; objectLink.categoryTxt = "Компьютерная техника";
            return ["<i>Выберите подкатегорию</i> - <b>Компьютерная техника:</b>", subCategoryBtn_16000]
        case 'c___Телефоны и планшеты':
            objectLink.category = KUFAR_TAXONOMY_IDS.ID_17000; objectLink.subCategory = ""; objectLink.categoryTxt = "Телефоны и планшеты";
            return ["<i>Выберите подкатегорию</i> - <b>Телефоны и планшеты:</b>", subCategoryBtn_17000]
        case 'c___Электроника':
            objectLink.category = KUFAR_TAXONOMY_IDS.ID_5000; objectLink.subCategory = ""; objectLink.categoryTxt = "Электроника";
            return ["<i>Выберите подкатегорию</i> - <b>Электроника:</b>", subCategoryBtn_5000]
        case 'c___Женский гардероб':
            objectLink.category = KUFAR_TAXONOMY_IDS.ID_8000; objectLink.subCategory = ""; objectLink.categoryTxt = "Женский гардероб";
            return ["<i>Выберите подкатегорию</i> - <b>Женский гардероб:</b>", subCategoryBtn_8000]
        case 'c___Мужской гардероб':
            objectLink.category = KUFAR_TAXONOMY_IDS.ID_19000; objectLink.subCategory = ""; objectLink.categoryTxt = "Мужской гардероб";
            return ["<i>Выберите подкатегорию</i> - <b>Мужской гардероб:</b>", subCategoryBtn_19000]
        case 'c___Красота и здоровье':
            objectLink.category = KUFAR_TAXONOMY_IDS.ID_18000; objectLink.subCategory = ""; objectLink.categoryTxt = "Красота и здоровье";
            return ["<i>Выберите подкатегорию</i> - <b>Красота и здоровье:</b>", subCategoryBtn_18000]
        case 'c___Всё для детей и мам':
            objectLink.category = KUFAR_TAXONOMY_IDS.ID_12000; objectLink.subCategory = ""; objectLink.categoryTxt = "Всё для детей и мам";
            return ["<i>Выберите подкатегорию</i> - <b>Всё для детей и мам:</b>", subCategoryBtn_12000]
        case 'c___Мебель':
            objectLink.category = KUFAR_TAXONOMY_IDS.ID_21000; objectLink.subCategory = ""; objectLink.categoryTxt = "Мебель";
            return ["<i>Выберите подкатегорию</i> - <b>Мебель:</b>", subCategoryBtn_21000]
        case 'c___Все для дома':
            objectLink.category = KUFAR_TAXONOMY_IDS.ID_3000; objectLink.subCategory = ""; objectLink.categoryTxt = "Все для дома";
            return ["<i>Выберите подкатегорию</i> - <b>Все для дома:</b>", subCategoryBtn_3000]
        case 'c___Ремонт и стройка':
            objectLink.category = KUFAR_TAXONOMY_IDS.ID_14000; objectLink.subCategory = ""; objectLink.categoryTxt = "Ремонт и стройка";
            return ["<i>Выберите подкатегорию</i> - <b>Ремонт и стройка:</b>", subCategoryBtn_14000]
        case 'c___Сад и огород':
            objectLink.category = KUFAR_TAXONOMY_IDS.ID_10000; objectLink.subCategory = ""; objectLink.categoryTxt = "Сад и огород";
            return ["<i>Выберите подкатегорию</i> - <b>Сад и огород:</b>", subCategoryBtn_10000]
        case 'c___Хобби, спорт и туризм':
            objectLink.category = KUFAR_TAXONOMY_IDS.ID_4000; objectLink.subCategory = ""; objectLink.categoryTxt = "Хобби, спорт и туризм";
            return ["<i>Выберите подкатегорию</i> - <b>Хобби, спорт и туризм:</b>", subCategoryBtn_4000]
        case 'c___Свадьба и праздники':
            objectLink.category = KUFAR_TAXONOMY_IDS.ID_9000; objectLink.subCategory = ""; objectLink.categoryTxt = "Свадьба и праздники";
            return ["<i>Выберите подкатегорию</i> - <b>Свадьба и праздники:</b>", subCategoryBtn_9000]
        case 'c___Животные':
            objectLink.category = KUFAR_TAXONOMY_IDS.ID_11000; objectLink.subCategory = ""; objectLink.categoryTxt = "Животные";
            return ["<i>Выберите подкатегорию</i> - <b>Животные:</b>", subCategoryBtn_11000]
        case 'c___Готовый бизнес и оборудование':
            objectLink.category = KUFAR_TAXONOMY_IDS.ID_20000; objectLink.subCategory = ""; objectLink.categoryTxt = "Готовый бизнес и оборудование";
            return ["<i>Выберите подкатегорию</i> - <b>Готовый бизнес и оборудование:</b>", subCategoryBtn_20000]
        case 'c___Работа':
            objectLink.category = KUFAR_TAXONOMY_IDS.ID_6000; objectLink.subCategory = ""; objectLink.categoryTxt = "Работа";
            return ["<i>Выберите подкатегорию</i> - <b>Работа:</b>", subCategoryBtn_6000]
        case 'c___Услуги':
            objectLink.category = KUFAR_TAXONOMY_IDS.ID_13000; objectLink.subCategory = ""; objectLink.categoryTxt = "Услуги";
            return ["<i>Выберите подкатегорию</i> - <b>Услуги:</b>", subCategoryBtn_13000]
        case 'c___Прочее':
            objectLink.category = KUFAR_TAXONOMY_IDS.ID_7000; objectLink.subCategory = ""; objectLink.categoryTxt = "Прочее";
            return ["<i>Выберите подкатегорию</i> - <b>Прочее:</b>", subCategoryBtn_7000]
    }
}


const subCategories_01_Switch = (action)=>{
    switch (action) {
        case 'с_01_По всей категории':
            return [KUFAR_TAXONOMY_IDS.ID_1000, "", "Недвижимость"]
        case 'с_01_Новостройки':
            return [KUFAR_TAXONOMY_IDS.ID_1000, KUFAR_TAXONOMY_IDS.ID_1120, "Недвижимость, Новостройки"]
        case 'с_01_Квартиры':
            return [KUFAR_TAXONOMY_IDS.ID_1000, KUFAR_TAXONOMY_IDS.ID_1010, "Недвижимость, Квартиры"]
        case 'с_01_Комнаты':
            return [KUFAR_TAXONOMY_IDS.ID_1000, KUFAR_TAXONOMY_IDS.ID_1040, "Недвижимость, Комнаты"]
        case 'с_01_Дома, дачи, коттеджи':
            return [KUFAR_TAXONOMY_IDS.ID_1000, KUFAR_TAXONOMY_IDS.ID_1020, "Недвижимость, Дома, дачи, коттеджи"]
        case 'с_01_Гаражи и стоянки':
            return [KUFAR_TAXONOMY_IDS.ID_1000, KUFAR_TAXONOMY_IDS.ID_1030, "Недвижимость, Гаражи и стоянки"]
        case 'с_01_Участки':
            return [KUFAR_TAXONOMY_IDS.ID_1000, KUFAR_TAXONOMY_IDS.ID_1080, "Недвижимость, Участки"]
        case 'с_01_Коммерческая недвижимость':
            return [KUFAR_TAXONOMY_IDS.ID_1000, KUFAR_TAXONOMY_IDS.ID_1050, "Недвижимость, Коммерческая недвижимость"]
    }
}

const subCategories_02_Switch = (action)=>{
    switch (action) {
        case 'с_02_По всей категории':
            return [KUFAR_TAXONOMY_IDS.ID_2000, "", "Авто и запчасти"]
        case 'с_02_Легковые авто':
            return [KUFAR_TAXONOMY_IDS.ID_2000, KUFAR_TAXONOMY_IDS.ID_2010, "Авто и запчасти, Легковые авто"]
        case 'с_02_Запчасти':
            return [KUFAR_TAXONOMY_IDS.ID_2000, KUFAR_TAXONOMY_IDS.ID_2040, "Авто и запчасти, Запчасти"]
        case 'с_02_Грузовики и автобусы':
            return [KUFAR_TAXONOMY_IDS.ID_2000, KUFAR_TAXONOMY_IDS.ID_2060, "Авто и запчасти, Грузовики и автобусы"]
        case 'с_02_Мототехника':
            return [KUFAR_TAXONOMY_IDS.ID_2000, KUFAR_TAXONOMY_IDS.ID_2030, "Авто и запчасти, Мототехника"]
        case 'с_02_Сельхозтехника':
            return [KUFAR_TAXONOMY_IDS.ID_2000, KUFAR_TAXONOMY_IDS.ID_2080, "Авто и запчасти, Сельхозтехника"]
        case 'с_02_Спецтехника':
            return [KUFAR_TAXONOMY_IDS.ID_2000, KUFAR_TAXONOMY_IDS.ID_2090, "Авто и запчасти, Спецтехника"]
        case 'с_02_Прицепы':
            return [KUFAR_TAXONOMY_IDS.ID_2000, KUFAR_TAXONOMY_IDS.ID_2020, "Авто и запчасти, Прицепы"]
        case 'с_02_Водный транспорт':
            return [KUFAR_TAXONOMY_IDS.ID_2000, KUFAR_TAXONOMY_IDS.ID_2050, "Авто и запчасти, Водный транспорт"]
        case 'с_02_Автокресла и бустеры':
            return [KUFAR_TAXONOMY_IDS.ID_2000, KUFAR_TAXONOMY_IDS.ID_2110, "Авто и запчасти, Автокресла и бустеры"]
        case 'с_02_Аксессуары':
            return [KUFAR_TAXONOMY_IDS.ID_2000, KUFAR_TAXONOMY_IDS.ID_2045, "Авто и запчасти, Аксессуары"]
        case 'с_02_Шины, диски':
            return [KUFAR_TAXONOMY_IDS.ID_2000, KUFAR_TAXONOMY_IDS.ID_2075, "Авто и запчасти, Шины, диски"]
        case 'с_02_Инструмент, оборудование':
            return [KUFAR_TAXONOMY_IDS.ID_2000, KUFAR_TAXONOMY_IDS.ID_2070, "Авто и запчасти, Инструмент, оборудование"]
        case 'с_02_Автохимия и автомасла':
            return [KUFAR_TAXONOMY_IDS.ID_2000, KUFAR_TAXONOMY_IDS.ID_2120, "Авто и запчасти, Автохимия и автомасла"]
        case 'с_02_Услуги для авто':
            return [KUFAR_TAXONOMY_IDS.ID_2000, KUFAR_TAXONOMY_IDS.ID_2100, "Авто и запчасти, Услуги для авто"]
    }
}

const subCategories_15_Switch = (action)=>{
    switch (action) {
        case 'с_15_По всей категории':
            return [KUFAR_TAXONOMY_IDS.ID_15000, "", "Бытовая техника"]
        case 'с_15_Техника для кухни':
            return [KUFAR_TAXONOMY_IDS.ID_15000, KUFAR_TAXONOMY_IDS.ID_15010, "Бытовая техника, Техника для кухни"]
        case 'с_15_Крупная техника для кухни':
            return [KUFAR_TAXONOMY_IDS.ID_15000, KUFAR_TAXONOMY_IDS.ID_15020, "Бытовая техника, Крупная техника для кухни"]
        case 'с_15_Техника для уборки':
            return [KUFAR_TAXONOMY_IDS.ID_15000, KUFAR_TAXONOMY_IDS.ID_15030, "Бытовая техника, Техника для уборки"]
        case 'с_15_Уход за одеждой, пошив':
            return [KUFAR_TAXONOMY_IDS.ID_15000, KUFAR_TAXONOMY_IDS.ID_15040, "Бытовая техника, Уход за одеждой, пошив"]
        case 'с_15_Климатическая техника':
            return [KUFAR_TAXONOMY_IDS.ID_15000, KUFAR_TAXONOMY_IDS.ID_15050, "Бытовая техника, Климатическая техника"]
        case 'с_15_Техника для красоты и здоровья':
            return [KUFAR_TAXONOMY_IDS.ID_15000, KUFAR_TAXONOMY_IDS.ID_15060, "Бытовая техника, Техника для красоты и здоровья"]
    }
}

const subCategories_16_Switch = (action)=>{
    switch (action) {
        case 'с_16_По всей категории':
            return [KUFAR_TAXONOMY_IDS.ID_16000, "", "Компьютерная техника"]
        case 'с_16_Ноутбуки':
            return [KUFAR_TAXONOMY_IDS.ID_16000, KUFAR_TAXONOMY_IDS.ID_16040, "Компьютерная техника, Ноутбуки"]
        case 'с_16_Компьютеры / системные блоки':
            return [KUFAR_TAXONOMY_IDS.ID_16000, KUFAR_TAXONOMY_IDS.ID_16020, "Компьютерная техника, Компьютеры / системные блоки"]
        case 'с_16_Мониторы':
            return [KUFAR_TAXONOMY_IDS.ID_16000, KUFAR_TAXONOMY_IDS.ID_16030, "Компьютерная техника, Мониторы"]
        case 'с_16_Комплектующие':
            return [KUFAR_TAXONOMY_IDS.ID_16000, KUFAR_TAXONOMY_IDS.ID_16010, "Компьютерная техника, Комплектующие"]
        case 'с_16_Оргтехника':
            return [KUFAR_TAXONOMY_IDS.ID_16000, KUFAR_TAXONOMY_IDS.ID_16050, "Компьютерная техника, Оргтехника"]
        case 'с_16_Периферия и аксессуары':
            return [KUFAR_TAXONOMY_IDS.ID_16000, KUFAR_TAXONOMY_IDS.ID_16060, "Компьютерная техника, Периферия и аксессуары"]
        case 'с_16_Сетевое оборудование':
            return [KUFAR_TAXONOMY_IDS.ID_16000, KUFAR_TAXONOMY_IDS.ID_16070, "Компьютерная техника, Сетевое оборудование"]
        case 'с_16_Прочие компьютерные товары':
            return [KUFAR_TAXONOMY_IDS.ID_16000, KUFAR_TAXONOMY_IDS.ID_16080, "Компьютерная техника, Прочие компьютерные товары"]
    }
}

const subCategories_17_Switch = (action)=>{
    switch (action) {
        case 'с_17_По всей категории':
            return [KUFAR_TAXONOMY_IDS.ID_17000, "", "Телефоны и планшеты"]
        case 'с_17_Мобильные телефоны':
            return [KUFAR_TAXONOMY_IDS.ID_17000, KUFAR_TAXONOMY_IDS.ID_17010, "Телефоны и планшеты, Мобильные телефоны"]
        case 'с_17_Комплектующие для телефонов':
            return [KUFAR_TAXONOMY_IDS.ID_17000, KUFAR_TAXONOMY_IDS.ID_17020, "Телефоны и планшеты, Комплектующие для телефонов"]
        case 'с_17_Аксессуары для телефонов':
            return [KUFAR_TAXONOMY_IDS.ID_17000, KUFAR_TAXONOMY_IDS.ID_17030, "Телефоны и планшеты, Аксессуары для телефонов"]
        case 'с_17_Телефония и связь':
            return [KUFAR_TAXONOMY_IDS.ID_17000, KUFAR_TAXONOMY_IDS.ID_17040, "Телефоны и планшеты, Телефония и связь"]
        case 'с_17_Планшеты':
            return [KUFAR_TAXONOMY_IDS.ID_17000, KUFAR_TAXONOMY_IDS.ID_17050, "Телефоны и планшеты, Планшеты"]
        case 'с_17_Графические планшеты':
            return [KUFAR_TAXONOMY_IDS.ID_17000, KUFAR_TAXONOMY_IDS.ID_17060, "Телефоны и планшеты, Графические планшеты"]
        case 'с_17_Электронные книги':
            return [KUFAR_TAXONOMY_IDS.ID_17000, KUFAR_TAXONOMY_IDS.ID_17070, "Телефоны и планшеты, Электронные книги"]
        case 'с_17_Умные часы и фитнес-браслеты':
            return [KUFAR_TAXONOMY_IDS.ID_17000, KUFAR_TAXONOMY_IDS.ID_17090, "Телефоны и планшеты, Умные часы и фитнес-браслеты"]
        case 'с_17_Аксессуары для планшетов и книг':
            return [KUFAR_TAXONOMY_IDS.ID_17000, KUFAR_TAXONOMY_IDS.ID_17080, "Телефоны и планшеты, Аксессуары для планшетов и книг"]
        case 'с_17_Наушники':
            return [KUFAR_TAXONOMY_IDS.ID_17000, KUFAR_TAXONOMY_IDS.ID_17100, "Телефоны и планшеты, Наушники"]
    }
}


const subCategories_05_Switch = (action)=>{
    switch (action) {
        case 'с_05_По всей категории':
            return [KUFAR_TAXONOMY_IDS.ID_5000, "", "Электроника"]
        case 'с_05_Аудиотехника':
            return [KUFAR_TAXONOMY_IDS.ID_5000, KUFAR_TAXONOMY_IDS.ID_5020, "Электроника, Аудиотехника"]
        case 'с_05_Наушники':
            return [KUFAR_TAXONOMY_IDS.ID_5000, KUFAR_TAXONOMY_IDS.ID_5100, "Электроника, Наушники"]
        case 'с_05_ТВ и видеотехника':
            return [KUFAR_TAXONOMY_IDS.ID_5000, KUFAR_TAXONOMY_IDS.ID_5060, "Электроника, ТВ и видеотехника"]
        case 'с_05_Фототехника и оптика':
            return [KUFAR_TAXONOMY_IDS.ID_5000, KUFAR_TAXONOMY_IDS.ID_5070, "Электроника, Фототехника и оптика"]
        case 'с_05_Игры и приставки':
            return [KUFAR_TAXONOMY_IDS.ID_5000, KUFAR_TAXONOMY_IDS.ID_5040, "Электроника, Игры и приставки"]
        case 'с_05_Безопасность и умный дом':
            return [KUFAR_TAXONOMY_IDS.ID_5000, KUFAR_TAXONOMY_IDS.ID_5110, "Электроника, Безопасность и умный дом"]   
    }
}




const subCategories_08_Switch = (action)=>{
    switch (action) {
        case 'с_08_По всей категории':
            return [KUFAR_TAXONOMY_IDS.ID_8000, "", "Женский гардероб"]
        case 'с_08_Премиум одежда':
            return [KUFAR_TAXONOMY_IDS.ID_8000, KUFAR_TAXONOMY_IDS.ID_8110, "Женский гардероб, Премиум одежда"]
        case 'с_08_Женская одежда':
            return [KUFAR_TAXONOMY_IDS.ID_8000, KUFAR_TAXONOMY_IDS.ID_8080, "Женский гардероб, Женская одежда"]
        case 'с_08_Женская обувь':
            return [KUFAR_TAXONOMY_IDS.ID_8000, KUFAR_TAXONOMY_IDS.ID_8100, "Женский гардероб, Женская обувь"]
        case 'с_08_Женские аксессуары':
            return [KUFAR_TAXONOMY_IDS.ID_8000, KUFAR_TAXONOMY_IDS.ID_8020, "Женский гардероб, Женские аксессуары"]
        case 'с_08_Ремонт и пошив одежды':
            return [KUFAR_TAXONOMY_IDS.ID_8000, KUFAR_TAXONOMY_IDS.ID_8050, "Женский гардероб, Ремонт и пошив одежды"]
        case 'с_08_Одежда для беременных':
            return [KUFAR_TAXONOMY_IDS.ID_8000, KUFAR_TAXONOMY_IDS.ID_8060, "Женский гардероб, Одежда для беременных"]   
    }
}

const subCategories_19_Switch = (action)=>{
    switch (action) {
        case 'с_19_По всей категории':
            return [KUFAR_TAXONOMY_IDS.ID_19000, "", "Мужской гардероб"]
        case 'с_19_Мужская одежда':
            return [KUFAR_TAXONOMY_IDS.ID_19000, KUFAR_TAXONOMY_IDS.ID_19010, "Мужской гардероб, Мужская одежда"]
        case 'с_19_Мужская обувь':
            return [KUFAR_TAXONOMY_IDS.ID_19000, KUFAR_TAXONOMY_IDS.ID_19020, "Мужской гардероб, Мужская обувь"]
        case 'с_19_Мужские аксессуары':
            return [KUFAR_TAXONOMY_IDS.ID_19000, KUFAR_TAXONOMY_IDS.ID_19030, "Мужской гардероб, Мужские аксессуары"]
    }
}

const subCategories_18_Switch = (action)=>{
    switch (action) {
        case 'с_18_По всей категории':
            return [KUFAR_TAXONOMY_IDS.ID_18000, "", "Красота и здоровье"]
        case 'с_18_Декоративная косметика':
            return [KUFAR_TAXONOMY_IDS.ID_18000, KUFAR_TAXONOMY_IDS.ID_18010, "Красота и здоровье, Декоративная косметика"]
        case 'с_18_Уходовая косметика':
            return [KUFAR_TAXONOMY_IDS.ID_18000, KUFAR_TAXONOMY_IDS.ID_18020, "Красота и здоровье, Уходовая косметика"]
        case 'с_18_Парфюмерия':
            return [KUFAR_TAXONOMY_IDS.ID_18000, KUFAR_TAXONOMY_IDS.ID_18030, "Красота и здоровье, Парфюмерия"]
        case 'с_18_Маникюр, педикюр':
            return [KUFAR_TAXONOMY_IDS.ID_18000, KUFAR_TAXONOMY_IDS.ID_18040, "Красота и здоровье, Маникюр, педикюр"]
        case 'с_18_Средства для волос':
            return [KUFAR_TAXONOMY_IDS.ID_18000, KUFAR_TAXONOMY_IDS.ID_18050, "Красота и здоровье, Средства для волос"]
        case 'с_18_Средства гигиены, депиляция':
            return [KUFAR_TAXONOMY_IDS.ID_18000, KUFAR_TAXONOMY_IDS.ID_18060, "Красота и здоровье, Средства гигиены, депиляция"]
        case 'с_18_Ресницы и брови, татуаж':
            return [KUFAR_TAXONOMY_IDS.ID_18000, KUFAR_TAXONOMY_IDS.ID_18070, "Красота и здоровье, Ресницы и брови, татуаж"]
        case 'с_18_Косметические аксессуары':
            return [KUFAR_TAXONOMY_IDS.ID_18000, KUFAR_TAXONOMY_IDS.ID_18090, "Красота и здоровье, Косметические аксессуары"]
        case 'с_18_Медицинские товары':
            return [KUFAR_TAXONOMY_IDS.ID_18000, KUFAR_TAXONOMY_IDS.ID_18080, "Красота и здоровье, Медицинские товары"]
        case 'с_18_Техника для красоты и здоровья':
            return [KUFAR_TAXONOMY_IDS.ID_18000, KUFAR_TAXONOMY_IDS.ID_8120, "Красота и здоровье, Техника для красоты и здоровья"]
        case 'с_18_Услуги: красота и здоровье':
            return [KUFAR_TAXONOMY_IDS.ID_18000, KUFAR_TAXONOMY_IDS.ID_18100, "Красота и здоровье, Услуги: красота и здоровье"]   
    }
}


const subCategories_12_Switch = (action)=>{
    switch (action) {
        case 'с_12_По всей категории':
            return [KUFAR_TAXONOMY_IDS.ID_12000, "", "Всё для детей и мам"]
        case 'с_12_Одежда до KUFAR_TAXONOMY_IDS.ID_1 года':
            return [KUFAR_TAXONOMY_IDS.ID_12000, KUFAR_TAXONOMY_IDS.ID_12010, "Всё для детей и мам, Одежда до KUFAR_TAXONOMY_IDS.ID_1 года"]
        case 'с_12_Одежда для девочек':
            return [KUFAR_TAXONOMY_IDS.ID_12000, KUFAR_TAXONOMY_IDS.ID_12140, "Всё для детей и мам, Одежда для девочек"]
        case 'с_12_Одежда для мальчиков':
            return [KUFAR_TAXONOMY_IDS.ID_12000, KUFAR_TAXONOMY_IDS.ID_12150, "Всё для детей и мам, Одежда для мальчиков"]
        case 'с_12_Аксессуары для детей':
            return [KUFAR_TAXONOMY_IDS.ID_12000, KUFAR_TAXONOMY_IDS.ID_12170, "Всё для детей и мам, Аксессуары для детей"]
        case 'с_12_Детская обувь':
            return [KUFAR_TAXONOMY_IDS.ID_12000, KUFAR_TAXONOMY_IDS.ID_12020, "Всё для детей и мам, Детская обувь"]
        case 'с_12_Ходунки, шезлонги, качели':
            return [KUFAR_TAXONOMY_IDS.ID_12000, KUFAR_TAXONOMY_IDS.ID_12040, "Всё для детей и мам, Ходунки, шезлонги, качели"]
        case 'с_12_Коляски':
            return [KUFAR_TAXONOMY_IDS.ID_12000, KUFAR_TAXONOMY_IDS.ID_12050, "Всё для детей и мам, Коляски"]
        case 'с_12_Автокресла и бустеры':
            return [KUFAR_TAXONOMY_IDS.ID_12000, KUFAR_TAXONOMY_IDS.ID_12060, "Всё для детей и мам, Автокресла и бустеры"]
        case 'с_12_Кормление и уход':
            return [KUFAR_TAXONOMY_IDS.ID_12000, KUFAR_TAXONOMY_IDS.ID_12070, "Всё для детей и мам, Кормление и уход"]
        case 'с_12_Текстиль для детей':
            return [KUFAR_TAXONOMY_IDS.ID_12000, KUFAR_TAXONOMY_IDS.ID_12160, "Всё для детей и мам, Текстиль для детей"]
        case 'с_12_Сумки-кенгуру и слинги':
            return [KUFAR_TAXONOMY_IDS.ID_12000, KUFAR_TAXONOMY_IDS.ID_12080, "Всё для детей и мам, Сумки-кенгуру и слинги"]
        case 'с_12_Игрушки и книги':
            return [KUFAR_TAXONOMY_IDS.ID_12000, KUFAR_TAXONOMY_IDS.ID_12090, "Всё для детей и мам, Игрушки и книги"]
        case 'с_12_Детский транспорт':
            return [KUFAR_TAXONOMY_IDS.ID_12000, KUFAR_TAXONOMY_IDS.ID_12100, "Всё для детей и мам, Детский транспорт"]
        case 'с_12_Товары для мам':
            return [KUFAR_TAXONOMY_IDS.ID_12000, KUFAR_TAXONOMY_IDS.ID_12110, "Всё для детей и мам, Товары для мам"]
        case 'с_12_Одежда для беременных':
            return [KUFAR_TAXONOMY_IDS.ID_12000, KUFAR_TAXONOMY_IDS.ID_12120, "Всё для детей и мам, Одежда для беременных"]
        case 'с_12_Прочие товары для детей':
            return [KUFAR_TAXONOMY_IDS.ID_12000, KUFAR_TAXONOMY_IDS.ID_12130, "Всё для детей и мам, Прочие товары для детей"]
        case 'с_12_Детская мебель':
            return [KUFAR_TAXONOMY_IDS.ID_12000, KUFAR_TAXONOMY_IDS.ID_12180, "Всё для детей и мам, Детская мебель"]  
    }
}


const subCategories_21_Switch = (action)=>{
    switch (action) {
        case 'с_21_По всей категории':
            return [KUFAR_TAXONOMY_IDS.ID_21000, "", "Мебель"]
        case 'с_21_Банкетки, пуфики':
            return [KUFAR_TAXONOMY_IDS.ID_21000, KUFAR_TAXONOMY_IDS.ID_21010, "Мебель, Банкетки, пуфики"]
        case 'с_21_Вешалки, прихожие':
            return [KUFAR_TAXONOMY_IDS.ID_21000, KUFAR_TAXONOMY_IDS.ID_21020, "Мебель, Вешалки, прихожие"]
        case 'с_21_Детская мебель':
            return [KUFAR_TAXONOMY_IDS.ID_21000, KUFAR_TAXONOMY_IDS.ID_21180, "Мебель, Детская мебель"]
        case 'с_21_Комоды':
            return [KUFAR_TAXONOMY_IDS.ID_21000, KUFAR_TAXONOMY_IDS.ID_21030, "Мебель, Комоды"]
        case 'с_21_Кровати,матрасы':
            return [KUFAR_TAXONOMY_IDS.ID_21000, KUFAR_TAXONOMY_IDS.ID_21040, "Мебель, Кровати,матрасы"]
        case 'с_21_Кухни':
            return [KUFAR_TAXONOMY_IDS.ID_21000, KUFAR_TAXONOMY_IDS.ID_21050, "Мебель, Ходунки, Кухни"]
        case 'с_21_Кухонные уголки':
            return [KUFAR_TAXONOMY_IDS.ID_21000, KUFAR_TAXONOMY_IDS.ID_21060, "Мебель, Кухонные уголки"]
        case 'с_21_Мягкая мебель':
            return [KUFAR_TAXONOMY_IDS.ID_21000, KUFAR_TAXONOMY_IDS.ID_21070, "Мебель, Мягкая мебель"]
        case 'с_21_Полки, стеллажи, шкафчики':
            return [KUFAR_TAXONOMY_IDS.ID_21000, KUFAR_TAXONOMY_IDS.ID_21090, "Мебель, Полки, стеллажи, шкафчики"]
        case 'с_21_Спальные гарнитуры':
            return [KUFAR_TAXONOMY_IDS.ID_21000, KUFAR_TAXONOMY_IDS.ID_21100, "Мебель, Спальные гарнитуры"]
        case 'с_21_Стенки, секции, модули':
            return [KUFAR_TAXONOMY_IDS.ID_21000, KUFAR_TAXONOMY_IDS.ID_21110, "Мебель, Стенки, секции, модули"]
        case 'с_21_Столы и обеденные группы':
            return [KUFAR_TAXONOMY_IDS.ID_21000, KUFAR_TAXONOMY_IDS.ID_21120, "Мебель, Столы и обеденные группы"]
        case 'с_21_Стулья':
            return [KUFAR_TAXONOMY_IDS.ID_21000, KUFAR_TAXONOMY_IDS.ID_21130, "Мебель, Стулья"]
        case 'с_21_Тумбы, буфеты':
            return [KUFAR_TAXONOMY_IDS.ID_21000, KUFAR_TAXONOMY_IDS.ID_21140, "Мебель, Тумбы, буфеты"]
        case 'с_21_Шкафы':
            return [KUFAR_TAXONOMY_IDS.ID_21000, KUFAR_TAXONOMY_IDS.ID_21150, "Мебель, Шкафы"]
        case 'с_21_Мебельная фурнитура и составл.':
            return [KUFAR_TAXONOMY_IDS.ID_21000, KUFAR_TAXONOMY_IDS.ID_21160, "Мебель, Мебельная фурнитура и составляющ."]
        case 'с_21_Прочая мебель':
            return [KUFAR_TAXONOMY_IDS.ID_21000, KUFAR_TAXONOMY_IDS.ID_21170, "Мебель, Прочая мебель"]   
    }
}

const subCategories_03_Switch = (action)=>{
    switch (action) {
        case 'с_03_По всей категории':
            return [KUFAR_TAXONOMY_IDS.ID_3000, "", "Все для дома"]
        case 'с_03_Предметы интерьера, зеркала':
            return [KUFAR_TAXONOMY_IDS.ID_3000, KUFAR_TAXONOMY_IDS.ID_3060, "Все для дома, Предметы интерьера, зеркала"]
        case 'с_03_Шторы, жалюзи, карнизы':
            return [KUFAR_TAXONOMY_IDS.ID_3000, KUFAR_TAXONOMY_IDS.ID_3150, "Все для дома, Шторы, жалюзи, карнизы"]
        case 'с_03_Текстиль и ковры':
            return [KUFAR_TAXONOMY_IDS.ID_3000, KUFAR_TAXONOMY_IDS.ID_3160, "Все для дома, Текстиль и ковры"]
        case 'с_03_Освещение':
            return [KUFAR_TAXONOMY_IDS.ID_3000, KUFAR_TAXONOMY_IDS.ID_3170, "Все для дома, Освещение"]
        case 'с_03_Хозяйственные товары':
            return [KUFAR_TAXONOMY_IDS.ID_3000, KUFAR_TAXONOMY_IDS.ID_3110, "Все для дома, Хозяйственные товары"]
        case 'с_03_Посуда и кухонные аксессуары':
            return [KUFAR_TAXONOMY_IDS.ID_3000, KUFAR_TAXONOMY_IDS.ID_3100, "Все для дома, Посуда и кухонные аксессуары"]
        case 'с_03_Комнатные растения':
            return [KUFAR_TAXONOMY_IDS.ID_3000, KUFAR_TAXONOMY_IDS.ID_3120, "Все для дома, Комнатные растения"]
        case 'с_03_Бытовые услуги':
            return [KUFAR_TAXONOMY_IDS.ID_3000, KUFAR_TAXONOMY_IDS.ID_3130, "Все для дома, Бытовые услуги"]
        case 'с_03_Ремонт':
            return [KUFAR_TAXONOMY_IDS.ID_3000, KUFAR_TAXONOMY_IDS.ID_3140, "Все для дома, Ремонт, сборка, перетяжка мебели"]  
    }
}




const subCategories_14_Switch = (action)=>{
    switch (action) {
        case 'с_14_По всей категории':
            return [KUFAR_TAXONOMY_IDS.ID_14000, "", "Ремонт и стройка"]
        case 'с_14_Строительный инструмент':
            return [KUFAR_TAXONOMY_IDS.ID_14000, KUFAR_TAXONOMY_IDS.ID_14010, "Ремонт и стройка, Строительный инструмент"]
        case 'с_14_Строительное оборудование':
            return [KUFAR_TAXONOMY_IDS.ID_14000, KUFAR_TAXONOMY_IDS.ID_14180, "Ремонт и стройка, Строительное оборудование"]
        case 'с_14_Сантехника и отопление':
            return [KUFAR_TAXONOMY_IDS.ID_14000, KUFAR_TAXONOMY_IDS.ID_14020, "Ремонт и стройка, Сантехника и отопление"]
        case 'с_14_Стройматериалы':
            return [KUFAR_TAXONOMY_IDS.ID_14000, KUFAR_TAXONOMY_IDS.ID_14030, "Ремонт и стройка, Стройматериалы"]
        case 'с_14_Отделочные материалы':
            return [KUFAR_TAXONOMY_IDS.ID_14000, KUFAR_TAXONOMY_IDS.ID_14040, "Ремонт и стройка, Отделочные материалы"]
        case 'с_14_Окна и двери':
            return [KUFAR_TAXONOMY_IDS.ID_14000, KUFAR_TAXONOMY_IDS.ID_14050, "Ремонт и стройка, Окна и двери"]
        case 'с_14_Дома, срубы и сооружения':
            return [KUFAR_TAXONOMY_IDS.ID_14000, KUFAR_TAXONOMY_IDS.ID_14080, "Ремонт и стройка, Дома, срубы и сооружения"]
        case 'с_14_Ворота, заборы':
            return [KUFAR_TAXONOMY_IDS.ID_14000, KUFAR_TAXONOMY_IDS.ID_14090, "Ремонт и стройка, Ворота, заборы"]
        case 'с_14_Электроснабжение':
            return [KUFAR_TAXONOMY_IDS.ID_14000, KUFAR_TAXONOMY_IDS.ID_14100, "Ремонт и стройка, Электроснабжение"]
        case 'с_14_Средства индивидуальной защиты':
            return [KUFAR_TAXONOMY_IDS.ID_14000, KUFAR_TAXONOMY_IDS.ID_14190, "Ремонт и стройка, Средства индивидуальной защиты"]
        case 'с_14_Прочее для ремонта и стройки':
            return [KUFAR_TAXONOMY_IDS.ID_14000, KUFAR_TAXONOMY_IDS.ID_14060, "Ремонт и стройка, Прочее для ремонта и стройки"]
        case 'с_14_Строительные работы':
            return [KUFAR_TAXONOMY_IDS.ID_14000, KUFAR_TAXONOMY_IDS.ID_14070, "Ремонт и стройка, Строительные работы"]
        case 'с_14_Ремонт квартиры, дома':
            return [KUFAR_TAXONOMY_IDS.ID_14000, KUFAR_TAXONOMY_IDS.ID_14170, "Ремонт и стройка, Ремонт квартиры, дома"]  
    }
}


const subCategories_10_Switch = (action)=>{
    switch (action) {
        case 'с_10_По всей категории':
            return [KUFAR_TAXONOMY_IDS.ID_10000, "", "Сад и огород"]
        case 'с_10_Садовая мебель и бассейны':
            return [KUFAR_TAXONOMY_IDS.ID_10000, KUFAR_TAXONOMY_IDS.ID_10010, "Сад и огород, Садовая мебель и бассейны"]
        case 'с_10_Мангалы, аксессуары, топливо':
            return [KUFAR_TAXONOMY_IDS.ID_10000, KUFAR_TAXONOMY_IDS.ID_10100, "Сад и огород, Мангалы, аксессуары, топливо"]
        case 'с_10_Мотоблоки и культиваторы':
            return [KUFAR_TAXONOMY_IDS.ID_10000, KUFAR_TAXONOMY_IDS.ID_10110, "Сад и огород, Мотоблоки и культиваторы"]
        case 'с_10_Садовая техника':
            return [KUFAR_TAXONOMY_IDS.ID_10000, KUFAR_TAXONOMY_IDS.ID_10030, "Сад и огород, Садовая техника"]
        case 'с_10_Садовый инвентарь':
            return [KUFAR_TAXONOMY_IDS.ID_10000, KUFAR_TAXONOMY_IDS.ID_10050, "Сад и огород, Садовый инвентарь"]
        case 'с_10_Теплицы и парники':
            return [KUFAR_TAXONOMY_IDS.ID_10000, KUFAR_TAXONOMY_IDS.ID_10040, "Сад и огород, Теплицы и парники"]
        case 'с_10_Растения, рассада и семена':
            return [KUFAR_TAXONOMY_IDS.ID_10000, KUFAR_TAXONOMY_IDS.ID_10020, "Сад и огород, Растения, рассада и семена"]
        case 'с_10_Удобрения и агрохимия':
            return [KUFAR_TAXONOMY_IDS.ID_10000, KUFAR_TAXONOMY_IDS.ID_10060, "Сад и огород, Удобрения и агрохимия"]
        case 'с_10_Все для пчеловода':
            return [KUFAR_TAXONOMY_IDS.ID_10000, KUFAR_TAXONOMY_IDS.ID_10070, "Сад и огород, Все для пчеловода"]
        case 'с_10_Бани, хозблоки, санузлы':
            return [KUFAR_TAXONOMY_IDS.ID_10000, KUFAR_TAXONOMY_IDS.ID_10090, "Сад и огород, Бани, хозблоки, санузлы"]
        case 'с_10_Прочее для сада и огорода':
            return [KUFAR_TAXONOMY_IDS.ID_10000, KUFAR_TAXONOMY_IDS.ID_10080, "Сад и огород, Прочее для сада и огорода"]
        case 'с_10_Комнатные растения':
            return [KUFAR_TAXONOMY_IDS.ID_10000, KUFAR_TAXONOMY_IDS.ID_10120, "Сад и огород, Комнатные растения"]
        case 'с_10_Cельхозтехника':
            return [KUFAR_TAXONOMY_IDS.ID_10000, KUFAR_TAXONOMY_IDS.ID_10130, "Сад и огород, Cельхозтехника"]
        case 'с_10_Срубы, бытовки, кунги':
            return [KUFAR_TAXONOMY_IDS.ID_10000, KUFAR_TAXONOMY_IDS.ID_10140, "Сад и огород, Срубы, бытовки, кунги"]
        case 'с_10_Услуги: cад, благоустройство':
            return [KUFAR_TAXONOMY_IDS.ID_10000, KUFAR_TAXONOMY_IDS.ID_10150, "Сад и огород, Услуги: cад, благоустройство"] 
    }
}


const subCategories_04_Switch = (action)=>{
    switch (action) {
        case 'с_04_По всей категории':
            return [KUFAR_TAXONOMY_IDS.ID_4000, "", "Хобби, спорт и туризм"]
        case 'с_04_CD, DVD, пластинки':
            return [KUFAR_TAXONOMY_IDS.ID_4000, KUFAR_TAXONOMY_IDS.ID_4010, "Хобби, спорт и туризм, CD, DVD, пластинки"]
        case 'с_04_Антиквариат и коллекции':
            return [KUFAR_TAXONOMY_IDS.ID_4000, KUFAR_TAXONOMY_IDS.ID_4030, "Хобби, спорт и туризм, Антиквариат и коллекции"]
        case 'с_04_Билеты':
            return [KUFAR_TAXONOMY_IDS.ID_4000, KUFAR_TAXONOMY_IDS.ID_4120, "Хобби, спорт и туризм, Билеты"]
        case 'с_04_Книги и журналы':
            return [KUFAR_TAXONOMY_IDS.ID_4000, KUFAR_TAXONOMY_IDS.ID_4040, "Хобби, спорт и туризм, Книги и журналы"]
        case 'с_04_Металлоискатели':
            return [KUFAR_TAXONOMY_IDS.ID_4000, KUFAR_TAXONOMY_IDS.ID_4130, "Хобби, спорт и туризм, Металлоискатели"]
        case 'с_04_Музыкальные инструменты':
            return [KUFAR_TAXONOMY_IDS.ID_4000, KUFAR_TAXONOMY_IDS.ID_4070, "Хобби, спорт и туризм, Музыкальные инструменты"]
        case 'с_04_Настольные игры и пазлы':
            return [KUFAR_TAXONOMY_IDS.ID_4000, KUFAR_TAXONOMY_IDS.ID_4140, "Хобби, спорт и туризм, Настольные игры и пазлы"]
        case 'с_04_Охота и рыбалка':
            return [KUFAR_TAXONOMY_IDS.ID_4000, KUFAR_TAXONOMY_IDS.ID_4060, "Хобби, спорт и туризм, Охота и рыбалка"]
        case 'с_04_Туристические товары':
            return [KUFAR_TAXONOMY_IDS.ID_4000, KUFAR_TAXONOMY_IDS.ID_4090, "Хобби, спорт и туризм, Туристические товары"]
        case 'с_04_Радиоуправляемые модели':
            return [KUFAR_TAXONOMY_IDS.ID_4000, KUFAR_TAXONOMY_IDS.ID_4150, "Хобби, спорт и туризм, Радиоуправляемые модели"]
        case 'с_04_Рукоделие':
            return [KUFAR_TAXONOMY_IDS.ID_4000, KUFAR_TAXONOMY_IDS.ID_4080, "Хобби, спорт и туризм, Рукоделие"]
        case 'с_04_Спорттовары':
            return [KUFAR_TAXONOMY_IDS.ID_4000, KUFAR_TAXONOMY_IDS.ID_4020, "Хобби, спорт и туризм, Спорттовары"]
        case 'с_04_Велосипеды':
            return [KUFAR_TAXONOMY_IDS.ID_4000, KUFAR_TAXONOMY_IDS.ID_4050, "Хобби, спорт и туризм, Велосипеды"]
        case 'с_04_Электротранспорт':
            return [KUFAR_TAXONOMY_IDS.ID_4000, KUFAR_TAXONOMY_IDS.ID_4160, "Хобби, спорт и туризм, Электротранспорт"]
        case 'с_04_Туристические услуги':
            return [KUFAR_TAXONOMY_IDS.ID_4000, KUFAR_TAXONOMY_IDS.ID_4110, "Хобби, спорт и туризм, Туристические услуги"]
        case 'с_04_Прочее в Хобби, спорт и туризм':
            return [KUFAR_TAXONOMY_IDS.ID_4000, KUFAR_TAXONOMY_IDS.ID_4100, "Хобби, спорт и туризм, Прочее в Хобби, спорт и туризм"]  
    }
}

const subCategories_09_Switch = (action)=>{
    switch (action) {
        case 'с_09_По всей категории':
            return [KUFAR_TAXONOMY_IDS.ID_9000, "", "Свадьба и праздники"]
        case 'с_09_Свадебные платья':
            return [KUFAR_TAXONOMY_IDS.ID_9000, KUFAR_TAXONOMY_IDS.ID_9020, "Свадьба и праздники, Свадебные платья"]
        case 'с_09_Свадебные костюмы':
            return [KUFAR_TAXONOMY_IDS.ID_9000, KUFAR_TAXONOMY_IDS.ID_9030, "Свадьба и праздники, Свадебные костюмы"]
        case 'с_09_Свадебная обувь':
            return [KUFAR_TAXONOMY_IDS.ID_9000, KUFAR_TAXONOMY_IDS.ID_9040, "Свадьба и праздники, Свадебная обувь"]
        case 'с_09_Свадебные аксессуары':
            return [KUFAR_TAXONOMY_IDS.ID_9000, KUFAR_TAXONOMY_IDS.ID_9050, "Свадьба и праздники, Свадебные аксессуары"]
        case 'с_09_Подарки и праздничные товары':
            return [KUFAR_TAXONOMY_IDS.ID_9000, KUFAR_TAXONOMY_IDS.ID_9010, "Свадьба и праздники, Подарки и праздничные товары"]
        case 'с_09_Карнавальные костюмы':
            return [KUFAR_TAXONOMY_IDS.ID_9000, KUFAR_TAXONOMY_IDS.ID_9070, "Свадьба и праздники, Карнавальные костюмы"]
        case 'с_09_Услуги для торжеств':
            return [KUFAR_TAXONOMY_IDS.ID_9000, KUFAR_TAXONOMY_IDS.ID_9060, "Свадьба и праздники, Карнавальные костюмы"]  
    }
}

const subCategories_11_Switch = (action)=>{
    switch (action) {
        case 'с_11_По всей категории':
            return [KUFAR_TAXONOMY_IDS.ID_11000, "", "Животные"]
        case 'с_11_Домашние питомцы':
            return [KUFAR_TAXONOMY_IDS.ID_11000, KUFAR_TAXONOMY_IDS.ID_11010, "Животные, Домашние питомцы"]
        case 'с_11_Сельхоз животные':
            return [KUFAR_TAXONOMY_IDS.ID_11000, KUFAR_TAXONOMY_IDS.ID_11020, "Животные, Сельхоз животные"]
        case 'с_11_Товары для животных':
            return [KUFAR_TAXONOMY_IDS.ID_11000, KUFAR_TAXONOMY_IDS.ID_11030, "Животные, Товары для животных"]
        case 'с_11_Вязка животных':
            return [KUFAR_TAXONOMY_IDS.ID_11000, KUFAR_TAXONOMY_IDS.ID_11050, "Животные, Вязка животных"]
        case 'с_11_Услуги для животных':
            return [KUFAR_TAXONOMY_IDS.ID_11000, KUFAR_TAXONOMY_IDS.ID_11040, "Животные, Услуги для животных"]    
    }
}

const subCategories_20_Switch = (action)=>{
    switch (action) {
        case 'с_20_По всей категории':
            return [KUFAR_TAXONOMY_IDS.ID_20000, "", "Готовый бизнес и оборудование"]
        case 'с_20_Готовый бизнес':
            return [KUFAR_TAXONOMY_IDS.ID_20000, KUFAR_TAXONOMY_IDS.ID_20010, "Готовый бизнес и оборудование, Готовый бизнес"]
        case 'с_20_Оборудование для бизнеса':
            return [KUFAR_TAXONOMY_IDS.ID_20000, KUFAR_TAXONOMY_IDS.ID_20020, "Готовый бизнес и оборудование, Оборудование для бизнеса"] 
    }
}

const subCategories_06_Switch = (action)=>{
    switch (action) {
        case 'с_06_По всей категории':
            return [KUFAR_TAXONOMY_IDS.ID_6000, "", "Работа"]
        case 'с_06_Вакансии':
            return [KUFAR_TAXONOMY_IDS.ID_6000, KUFAR_TAXONOMY_IDS.ID_6010, "Работа, Вакансии"]
        case 'с_06_Ищу работу':
            return [KUFAR_TAXONOMY_IDS.ID_6000, KUFAR_TAXONOMY_IDS.ID_6020, "Работа, Ищу работу"]   
    }
}


const subCategories_13_Switch = (action)=>{
    switch (action) {
        case 'с_13_По всей категории':
            return [KUFAR_TAXONOMY_IDS.ID_13000, "", "Услуги"]
        case 'с_13_Услуги для авто':
            return [KUFAR_TAXONOMY_IDS.ID_13000, KUFAR_TAXONOMY_IDS.ID_13010, "Услуги, Услуги для авто"]
        case 'с_13_Бытовые услуги':
            return [KUFAR_TAXONOMY_IDS.ID_13000, KUFAR_TAXONOMY_IDS.ID_13020, "Услуги, Бытовые услуги"]
        case 'с_13_Компьютерные услуги, интернет':
            return [KUFAR_TAXONOMY_IDS.ID_13000, KUFAR_TAXONOMY_IDS.ID_13030, "Услуги, Компьютерные услуги, интернет"]
        case 'с_13_Ремонт техники и электроники':
            return [KUFAR_TAXONOMY_IDS.ID_13000, KUFAR_TAXONOMY_IDS.ID_13210, "Услуги, Ремонт техники и электроники"]
        case 'с_13_Красота и здоровье':
            return [KUFAR_TAXONOMY_IDS.ID_13000, KUFAR_TAXONOMY_IDS.ID_13040, "Услуги, Красота и здоровье"]
        case 'с_13_Няни и сиделки':
            return [KUFAR_TAXONOMY_IDS.ID_13000, KUFAR_TAXONOMY_IDS.ID_13050, "Услуги, Няни и сиделки"]
        case 'с_13_Образовательные услуги':
            return [KUFAR_TAXONOMY_IDS.ID_13000, KUFAR_TAXONOMY_IDS.ID_13200, "Услуги, Образовательные услуги"]
        case 'с_13_Услуги переводчика, секретаря':
            return [KUFAR_TAXONOMY_IDS.ID_13000, KUFAR_TAXONOMY_IDS.ID_13060, "Услуги, Услуги переводчика, секретаря"]
        case 'с_13_Перевозки пассажиров и грузов':
            return [KUFAR_TAXONOMY_IDS.ID_13000, KUFAR_TAXONOMY_IDS.ID_13070, "Услуги, Перевозки пассажиров и грузов"]
        case 'с_13_Реклама, полиграфия':
            return [KUFAR_TAXONOMY_IDS.ID_13000, KUFAR_TAXONOMY_IDS.ID_13080, "Услуги, Реклама, полиграфия"]
        case 'с_13_Строительные работы':
            return [KUFAR_TAXONOMY_IDS.ID_13000, KUFAR_TAXONOMY_IDS.ID_13090, "Услуги, Строительные работы"]
        case 'с_13_Ремонт квартиры, дома':
            return [KUFAR_TAXONOMY_IDS.ID_13000, KUFAR_TAXONOMY_IDS.ID_13190, "Услуги, Ремонт квартиры, дома"]
        case 'с_13_Ремонт, сборка, перетяжка':
            return [KUFAR_TAXONOMY_IDS.ID_13000, KUFAR_TAXONOMY_IDS.ID_13180, "Услуги, Ремонт, сборка, перетяжка мебели"]
        case 'с_13_Ремонт и пошив одежды':
            return [KUFAR_TAXONOMY_IDS.ID_13000, KUFAR_TAXONOMY_IDS.ID_13160, "Услуги, Ремонт и пошив одежды"]
        case 'с_13_Сад, благоустройство':
            return [KUFAR_TAXONOMY_IDS.ID_13000, KUFAR_TAXONOMY_IDS.ID_13100, "Услуги, Сад, благоустройство"]
        case 'с_13_Услуги для животных':
            return [KUFAR_TAXONOMY_IDS.ID_13000, KUFAR_TAXONOMY_IDS.ID_13110, "Услуги, Услуги для животных"]
        case 'с_13_Фото и видеосъемка':
            return [KUFAR_TAXONOMY_IDS.ID_13000, KUFAR_TAXONOMY_IDS.ID_13120, "Услуги, Фото и видеосъемка"]
        case 'с_13_Юридические услуги':
            return [KUFAR_TAXONOMY_IDS.ID_13000, KUFAR_TAXONOMY_IDS.ID_13130, "Услуги, Юридические услуги"]
        case 'с_13_Туристические услуги':
            return [KUFAR_TAXONOMY_IDS.ID_13000, KUFAR_TAXONOMY_IDS.ID_13140, "Услуги, Туристические услуги"]
        case 'с_13_Услуги для торжеств':
            return [KUFAR_TAXONOMY_IDS.ID_13000, KUFAR_TAXONOMY_IDS.ID_13170, "Услуги, Услуги для торжеств"]
        case 'с_13_Аренда бань и беседок':
            return [KUFAR_TAXONOMY_IDS.ID_13000, KUFAR_TAXONOMY_IDS.ID_13220, "Услуги, Аренда бань и беседок"]
        case 'с_13_Прочие услуги':
            return [KUFAR_TAXONOMY_IDS.ID_13000, KUFAR_TAXONOMY_IDS.ID_13150, "Услуги, Прочие услуги"]
    }
}


const subCategories_07_Switch = (action)=>{

    switch (action) {
        case 'с_07_По всей категории':
            return [KUFAR_TAXONOMY_IDS.ID_7000, "", "Прочее"]
        case 'с_07_Бюро находок':
            return [KUFAR_TAXONOMY_IDS.ID_7000, KUFAR_TAXONOMY_IDS.ID_7030, "Прочее, Бюро находок"]
        case 'с_07_Кальяны':
            return [KUFAR_TAXONOMY_IDS.ID_7000, KUFAR_TAXONOMY_IDS.ID_7070, "Прочее, Кальяны"]
        case 'с_07_Канцелярские товары':
            return [KUFAR_TAXONOMY_IDS.ID_7000, KUFAR_TAXONOMY_IDS.ID_7060, "Прочее, Канцелярские товары"]
        case 'с_07_Продукты питания':
            return [KUFAR_TAXONOMY_IDS.ID_7000, KUFAR_TAXONOMY_IDS.ID_7020, "Прочее, Продукты питания"]
        case 'с_07_Электронные парогенераторы':
            return [KUFAR_TAXONOMY_IDS.ID_7000, KUFAR_TAXONOMY_IDS.ID_7080, "Прочее, Электронные парогенераторы"]
        case 'с_07_Спрос':
            return [KUFAR_TAXONOMY_IDS.ID_7000, KUFAR_TAXONOMY_IDS.ID_7040, "Прочее, Спрос"]
        case 'с_07_Все остальное':
            return [KUFAR_TAXONOMY_IDS.ID_7000, KUFAR_TAXONOMY_IDS.ID_7010, "Прочее, Все остальное"]    
    }
}




const statesSwitch = (action, objectLink)=>{

    switch (action) {
        case 's___Брестская':
            objectLink.state = KUFAR_TAXONOMY_IDS.ID_1; objectLink.town = ""; objectLink.placeTxt = "Брестская область";
            return ["Выберите город в - Брестская область:", subTownBtn_Brestskaya]
        case 's___Гомельская':
            objectLink.state = KUFAR_TAXONOMY_IDS.ID_2; objectLink.town = ""; objectLink.placeTxt = "Гомельская область";
            return ["Выберите город в - Гомельская область", subTownBtn_Gomelskaya]
        case 's___Гродненская':
            objectLink.state = KUFAR_TAXONOMY_IDS.ID_3; objectLink.town = ""; objectLink.placeTxt = "Гродненская область";
            return ["Выберите город в - Гродненская область", subTownBtn_Grodnenskaya]
        case 's___Могилевская':
            objectLink.state = KUFAR_TAXONOMY_IDS.ID_4; objectLink.town = ""; objectLink.placeTxt = "Могилевская область";
            return ["Выберите город в - Могилевская область", subTownBtn_Mogilevskaya]
        case 's___Минская':
            objectLink.state = KUFAR_TAXONOMY_IDS.ID_5; objectLink.town = ""; objectLink.placeTxt = "Минская область";
            return ["Выберите город в - Минская область", subTownBtn_Minskaya]
        case 's___Витебская':
            objectLink.state = KUFAR_TAXONOMY_IDS.ID_6; objectLink.town = ""; objectLink.placeTxt = "Витебская область";
            return ["Выберите город в - Витебская область", subTownBtn_Vitebskaya]
        case 's___Минск':
            objectLink.state = KUFAR_TAXONOMY_IDS.ID_7; objectLink.town = ""; objectLink.placeTxt = "Минск";
            return ["Выберите район в - Минск", subTownBtn_Minsk]
    }
}





const subStatesMinskSwitch = (action)=>{

    switch (action) {
        case 's_07_Минск':
            return [KUFAR_TAXONOMY_IDS.ID_7, "", "Минск"]
        case 's_07_Центральный':
            return [KUFAR_TAXONOMY_IDS.ID_7, KUFAR_TAXONOMY_IDS.ID_22, "Минск, Центральный"]
        case 's_07_Советский':
            return [KUFAR_TAXONOMY_IDS.ID_7, KUFAR_TAXONOMY_IDS.ID_23, "Минск, Советский"]
        case 's_07_Первомайский':
            return [KUFAR_TAXONOMY_IDS.ID_7, KUFAR_TAXONOMY_IDS.ID_24, "Минск, Первомайский"]
        case 's_07_Партизанский':
            return [KUFAR_TAXONOMY_IDS.ID_7, KUFAR_TAXONOMY_IDS.ID_25, "Минск, Партизанский"]
        case 's_07_Заводской':
            return [KUFAR_TAXONOMY_IDS.ID_7, KUFAR_TAXONOMY_IDS.ID_26, "Минск, Заводской"]
        case 's_07_Ленинский':
            return [KUFAR_TAXONOMY_IDS.ID_7, KUFAR_TAXONOMY_IDS.ID_27, "Минск, Ленинский"]
        case 's_07_Октябрьский':
            return [KUFAR_TAXONOMY_IDS.ID_7, KUFAR_TAXONOMY_IDS.ID_28, "Минск, Октябрьский"]
        case 's_07_Московский':
            return [KUFAR_TAXONOMY_IDS.ID_7, KUFAR_TAXONOMY_IDS.ID_29, "Минск, Московский"]  
        case 's_07_Фрунзенский':
            return [KUFAR_TAXONOMY_IDS.ID_7, KUFAR_TAXONOMY_IDS.ID_30, "Минск, Фрунзенский"]  
    }
}

const subStatesBrestskayaSwitch = (action)=>{
    switch (action) {
        case 's_01_Брестская область':
            return [KUFAR_TAXONOMY_IDS.ID_1, "", "Бресткая область"]
        case 's_01_Брест':
            return [KUFAR_TAXONOMY_IDS.ID_1, KUFAR_TAXONOMY_IDS.ID_1, "Бресткая область, Брест"]
        case 's_01_Барановичи':
            return [KUFAR_TAXONOMY_IDS.ID_1, KUFAR_TAXONOMY_IDS.ID_37, "Бресткая область, Барановичи"]
        case 's_01_Береза':
            return [KUFAR_TAXONOMY_IDS.ID_1, KUFAR_TAXONOMY_IDS.ID_38, "Бресткая область, Береза"]
        case 's_01_Белоозёрск':
            return [KUFAR_TAXONOMY_IDS.ID_1, KUFAR_TAXONOMY_IDS.ID_123, "Бресткая область, Белоозёрск"]
        case 's_01_Высокое':
            return [KUFAR_TAXONOMY_IDS.ID_1, KUFAR_TAXONOMY_IDS.ID_148, "Бресткая область, Высокое"]
        case 's_01_Ганцевичи':
            return [KUFAR_TAXONOMY_IDS.ID_1, KUFAR_TAXONOMY_IDS.ID_48, "Бресткая область, Ганцевичи"]
        case 's_01_Давид - Городок':
            return [KUFAR_TAXONOMY_IDS.ID_1, KUFAR_TAXONOMY_IDS.ID_147, "Бресткая область, Давид - Городок"]
        case 's_01_Дрогичин':
            return [KUFAR_TAXONOMY_IDS.ID_1, KUFAR_TAXONOMY_IDS.ID_49, "Бресткая область, Дрогичин"]  
        case 's_01_Жабинка':
            return [KUFAR_TAXONOMY_IDS.ID_1, KUFAR_TAXONOMY_IDS.ID_50, "Бресткая область, Жабинка"]  
        case 's_01_Иваново':
            return [KUFAR_TAXONOMY_IDS.ID_1, KUFAR_TAXONOMY_IDS.ID_51, "Бресткая область, Иваново"]
        case 's_01_Ивацевичи':
            return [KUFAR_TAXONOMY_IDS.ID_1, KUFAR_TAXONOMY_IDS.ID_52, "Бресткая область, Ивацевичи"]
        case 's_01_Каменец':
            return [KUFAR_TAXONOMY_IDS.ID_1, KUFAR_TAXONOMY_IDS.ID_53, "Бресткая область, Каменец"]
        case 's_01_Кобрин':
            return [KUFAR_TAXONOMY_IDS.ID_1, KUFAR_TAXONOMY_IDS.ID_2, "Бресткая область, Кобрин"]
        case 's_01_Лунинец':
            return [KUFAR_TAXONOMY_IDS.ID_1, KUFAR_TAXONOMY_IDS.ID_3, "Бресткая область, Лунинец"]  
        case 's_01_Ляховичи':
            return [KUFAR_TAXONOMY_IDS.ID_1, KUFAR_TAXONOMY_IDS.ID_54, "Бресткая область, Ляховичи"]  
        case 's_01_Малорита':
            return [KUFAR_TAXONOMY_IDS.ID_1, KUFAR_TAXONOMY_IDS.ID_55, "Бресткая область, Малорита"]
        case 's_01_Микашевичи':
            return [KUFAR_TAXONOMY_IDS.ID_1, KUFAR_TAXONOMY_IDS.ID_146, "Бресткая область, Микашевичи"]
        case 's_01_Пинск':
            return [KUFAR_TAXONOMY_IDS.ID_1, KUFAR_TAXONOMY_IDS.ID_4, "Бресткая область, Пинск"]
        case 's_01_Пружаны':
            return [KUFAR_TAXONOMY_IDS.ID_1, KUFAR_TAXONOMY_IDS.ID_56, "Бресткая область, Пружаны"]  
        case 's_01_Столин':
            return [KUFAR_TAXONOMY_IDS.ID_1, KUFAR_TAXONOMY_IDS.ID_57, "Бресткая область, Столин"]   
        case 's_01_Другие города':
            return [KUFAR_TAXONOMY_IDS.ID_1, KUFAR_TAXONOMY_IDS.ID_31, "Бресткая область, Другие города"]         
    }
}

const subStatesGomelskayaSwitch = (action)=>{

    switch (action) {
        case 's_02_Гомельская область':
            return [KUFAR_TAXONOMY_IDS.ID_2, "", "Гомельская область"]
        case 's_02_Гомель':
            return [KUFAR_TAXONOMY_IDS.ID_2, KUFAR_TAXONOMY_IDS.ID_5, "Гомельская область, Гомель"]
        case 's_02_Брагин':
            return [KUFAR_TAXONOMY_IDS.ID_2, KUFAR_TAXONOMY_IDS.ID_128, "Гомельская область, Брагин"]
        case 's_02_Буда-Кошелево':
            return [KUFAR_TAXONOMY_IDS.ID_2, KUFAR_TAXONOMY_IDS.ID_58, "Гомельская область, Буда-Кошелево"]
        case 's_02_Василевичи':
            return [KUFAR_TAXONOMY_IDS.ID_2, KUFAR_TAXONOMY_IDS.ID_149, "Гомельская область, Василевичи"]
        case 's_02_Ветка':
            return [KUFAR_TAXONOMY_IDS.ID_2, KUFAR_TAXONOMY_IDS.ID_59, "Гомельская область, Ветка"]
        case 's_02_Добруш':
            return [KUFAR_TAXONOMY_IDS.ID_2, KUFAR_TAXONOMY_IDS.ID_60, "Гомельская область, Добруш"]
        case 's_02_Ельск':
            return [KUFAR_TAXONOMY_IDS.ID_2, KUFAR_TAXONOMY_IDS.ID_61, "Гомельская область, Ельск"]
        case 's_02_Житковичи':
            return [KUFAR_TAXONOMY_IDS.ID_2, KUFAR_TAXONOMY_IDS.ID_62, "Гомельская область, Житковичи"]  
        case 's_02_Жлобин':
            return [KUFAR_TAXONOMY_IDS.ID_2, KUFAR_TAXONOMY_IDS.ID_6, "Гомельская область, Жлобин"]  
        case 's_02_Калинковичи':
            return [KUFAR_TAXONOMY_IDS.ID_2, KUFAR_TAXONOMY_IDS.ID_63, "Гомельская область, Калинковичи"]
        case 's_02_Корма':
            return [KUFAR_TAXONOMY_IDS.ID_2, KUFAR_TAXONOMY_IDS.ID_129, "Гомельская область, Корма"]
        case 's_02_Лельчицы':
            return [KUFAR_TAXONOMY_IDS.ID_2, KUFAR_TAXONOMY_IDS.ID_130, "Гомельская область, Лельчицы"]
        case 's_02_Лоев':
            return [KUFAR_TAXONOMY_IDS.ID_2, KUFAR_TAXONOMY_IDS.ID_131, "Гомельская область, Лоев"]
        case 's_02_Мозырь':
            return [KUFAR_TAXONOMY_IDS.ID_2,KUFAR_TAXONOMY_IDS.ID_7, "Гомельская область, Мозырь"]  
        case 's_02_г.п. Октябрьский':
            return [KUFAR_TAXONOMY_IDS.ID_2, KUFAR_TAXONOMY_IDS.ID_132, "Гомельская область, г.п. Октябрьский"]  
        case 's_02_Наровля':
            return [KUFAR_TAXONOMY_IDS.ID_2, KUFAR_TAXONOMY_IDS.ID_64, "Гомельская область, Наровля"]
        case 's_02_Петриков':
            return [KUFAR_TAXONOMY_IDS.ID_2, KUFAR_TAXONOMY_IDS.ID_65, "Гомельская область, Петриков"]
        case 's_02_Речица':
            return [KUFAR_TAXONOMY_IDS.ID_2, KUFAR_TAXONOMY_IDS.ID_8, "Гомельская область, Речица"]
        case 's_02_Рогачев':
            return [KUFAR_TAXONOMY_IDS.ID_2, KUFAR_TAXONOMY_IDS.ID_66, "Гомельская область, Рогачев"]  
        case 's_02_Светлогорск':
            return [KUFAR_TAXONOMY_IDS.ID_2, KUFAR_TAXONOMY_IDS.ID_39, "Гомельская область, Светлогорск"]   
        case 's_02_Хойники':
            return [KUFAR_TAXONOMY_IDS.ID_2, KUFAR_TAXONOMY_IDS.ID_67, "Гомельская область, Хойники"]
        case 's_02_Чечерск':
            return [KUFAR_TAXONOMY_IDS.ID_2, KUFAR_TAXONOMY_IDS.ID_68, "Гомельская область, Чечерск"]  
        case 's_02_Другие города':
            return [KUFAR_TAXONOMY_IDS.ID_2, KUFAR_TAXONOMY_IDS.ID_32, "Гомельская область, Другие города"]         
    }
}


const subStatesGrodnenskayaSwitch = (action)=>{

    switch (action) {
        case 's_03_Гродненская область':
            return [KUFAR_TAXONOMY_IDS.ID_3, "", "Гродненская область"]
        case 's_03_Гродно':
            return [KUFAR_TAXONOMY_IDS.ID_3, KUFAR_TAXONOMY_IDS.ID_9, "Гродненская область, Гродно"]
        case 's_03_Березовка':
            return [KUFAR_TAXONOMY_IDS.ID_3, KUFAR_TAXONOMY_IDS.ID_69, "Гродненская область, Березовка"]
        case 's_03_Берестовица':
            return [KUFAR_TAXONOMY_IDS.ID_3, KUFAR_TAXONOMY_IDS.ID_133, "Гродненская область, Берестовица"]
        case 's_03_Волковыск':
            return [KUFAR_TAXONOMY_IDS.ID_3, KUFAR_TAXONOMY_IDS.ID_40, "Гродненская область, Волковыск"]
        case 's_03_Вороново':
            return [KUFAR_TAXONOMY_IDS.ID_3, KUFAR_TAXONOMY_IDS.ID_134, "Гродненская область, Вороново"]
        case 's_03_Дятлово':
            return [KUFAR_TAXONOMY_IDS.ID_3, KUFAR_TAXONOMY_IDS.ID_70, "Гродненская область, Дятлово"]  
        case 's_03_Зельва':
            return [KUFAR_TAXONOMY_IDS.ID_3, KUFAR_TAXONOMY_IDS.ID_135, "Гродненская область, Зельва"]  
        case 's_03_Ивье':
            return [KUFAR_TAXONOMY_IDS.ID_3, KUFAR_TAXONOMY_IDS.ID_71, "Гродненская область, Ивье"]
        case 's_03_Кореличи':
            return [KUFAR_TAXONOMY_IDS.ID_3, KUFAR_TAXONOMY_IDS.ID_136, "Гродненская область, Кореличи"]
        case 's_03_Лида':
            return [KUFAR_TAXONOMY_IDS.ID_3, KUFAR_TAXONOMY_IDS.ID_10, "Гродненская область, Лида"]
        case 's_03_Мосты':
            return [KUFAR_TAXONOMY_IDS.ID_3, KUFAR_TAXONOMY_IDS.ID_72, "Гродненская область, Мосты"]
        case 's_03_Новогрудок':
            return [KUFAR_TAXONOMY_IDS.ID_3, KUFAR_TAXONOMY_IDS.ID_73, "Гродненская область, Новогрудок"]  
        case 's_03_Островец':
            return [KUFAR_TAXONOMY_IDS.ID_3, KUFAR_TAXONOMY_IDS.ID_74, "Гродненская область, Островец"]  
        case 's_03_Ошмяны':
            return [KUFAR_TAXONOMY_IDS.ID_3, KUFAR_TAXONOMY_IDS.ID_75, "Гродненская область, Ошмяны"]
        case 's_03_Свислочь':
            return [KUFAR_TAXONOMY_IDS.ID_3, KUFAR_TAXONOMY_IDS.ID_76, "Гродненская область, Свислочь"]
        case 's_03_Скидель':
            return [KUFAR_TAXONOMY_IDS.ID_3, KUFAR_TAXONOMY_IDS.ID_77, "Гродненская область, Скидель"]
        case 's_03_Слоним':
            return [KUFAR_TAXONOMY_IDS.ID_3, KUFAR_TAXONOMY_IDS.ID_11, "Гродненская область, Слоним"]  
        case 's_03_Сморгонь':
            return [KUFAR_TAXONOMY_IDS.ID_3, KUFAR_TAXONOMY_IDS.ID_41, "Гродненская область, Сморгонь"]   
        case 's_03_Щучин':
            return [KUFAR_TAXONOMY_IDS.ID_3, KUFAR_TAXONOMY_IDS.ID_78, "Гродненская область, Щучин"]
        case 's_03_Другие города':
            return [KUFAR_TAXONOMY_IDS.ID_3, KUFAR_TAXONOMY_IDS.ID_33, "Гродненская область, Другие города"]         
    }
}

const subStatesMogilevskayaSwitch = (action)=>{

    switch (action) {
        case 's_04_Могилевская область':
            return [KUFAR_TAXONOMY_IDS.ID_4, "", "Могилевская область"]
        case 's_04_Могилев':
            return [KUFAR_TAXONOMY_IDS.ID_4, KUFAR_TAXONOMY_IDS.ID_13, "Могилевская область, Могилев"]
        case 's_04_Белыничи':
            return [KUFAR_TAXONOMY_IDS.ID_4, KUFAR_TAXONOMY_IDS.ID_137, "Могилевская область, Белыничи"]
        case 's_04_Бобруйск':
            return [KUFAR_TAXONOMY_IDS.ID_4, KUFAR_TAXONOMY_IDS.ID_12, "Могилевская область, Бобруйск"]
        case 's_04_Быхов':
            return [KUFAR_TAXONOMY_IDS.ID_4, KUFAR_TAXONOMY_IDS.ID_79, "Могилевская область, Быхов"]
        case 's_04_Глуск':
            return [KUFAR_TAXONOMY_IDS.ID_4, KUFAR_TAXONOMY_IDS.ID_80, "Могилевская область, Глуск"]
        case 's_04_Горки':
            return [KUFAR_TAXONOMY_IDS.ID_4, KUFAR_TAXONOMY_IDS.ID_42, "Могилевская область, Горки"]
        case 's_04_Дрибин':
            return [KUFAR_TAXONOMY_IDS.ID_4, KUFAR_TAXONOMY_IDS.ID_138, "Могилевская область, Дрибин"]
        case 's_04_Кировск':
            return [KUFAR_TAXONOMY_IDS.ID_4, KUFAR_TAXONOMY_IDS.ID_81, "Могилевская область, Кировск"]  
        case 's_04_Климовичи':
            return [KUFAR_TAXONOMY_IDS.ID_4, KUFAR_TAXONOMY_IDS.ID_82, "Могилевская область, Климовичи"]  
        case 's_04_Кличев':
            return [KUFAR_TAXONOMY_IDS.ID_4, KUFAR_TAXONOMY_IDS.ID_83, "Могилевская область, Кличев"]
        case 's_04_Краснополье':
            return [KUFAR_TAXONOMY_IDS.ID_4, KUFAR_TAXONOMY_IDS.ID_139, "Могилевская область, Краснополье"]
        case 's_04_Круглое':
            return [KUFAR_TAXONOMY_IDS.ID_4, KUFAR_TAXONOMY_IDS.ID_140, "Могилевская область, Круглое"]
        case 's_04_Костюковичи':
            return [KUFAR_TAXONOMY_IDS.ID_4, KUFAR_TAXONOMY_IDS.ID_84, "Могилевская область, Костюковичи"]
        case 's_04_Кричев':
            return [KUFAR_TAXONOMY_IDS.ID_4, KUFAR_TAXONOMY_IDS.ID_43, "Могилевская область, Кричев"]  
        case 's_04_Мстиславль':
            return [KUFAR_TAXONOMY_IDS.ID_4, KUFAR_TAXONOMY_IDS.ID_85, "Могилевская область, Мстиславль"]  
        case 's_04_Осиповичи':
            return [KUFAR_TAXONOMY_IDS.ID_4, KUFAR_TAXONOMY_IDS.ID_14, "Могилевская область, Осиповичи"]
        case 's_04_Славгород':
            return [KUFAR_TAXONOMY_IDS.ID_4, KUFAR_TAXONOMY_IDS.ID_86, "Могилевская область, Славгород"]
        case 's_04_Чаусы':
            return [KUFAR_TAXONOMY_IDS.ID_4, KUFAR_TAXONOMY_IDS.ID_87, "Могилевская область, Чаусы"]
        case 's_04_Чериков':
            return [KUFAR_TAXONOMY_IDS.ID_4, KUFAR_TAXONOMY_IDS.ID_88, "Могилевская область, Чериков"]  
        case 's_04_Шклов':
            return [KUFAR_TAXONOMY_IDS.ID_4, KUFAR_TAXONOMY_IDS.ID_89, "Могилевская область, Шклов"]   
        case 's_04_Хотимск':
            return [KUFAR_TAXONOMY_IDS.ID_4, KUFAR_TAXONOMY_IDS.ID_141, "Могилевская область, Хотимск"]
        case 's_04_Другие города':
            return [KUFAR_TAXONOMY_IDS.ID_4, KUFAR_TAXONOMY_IDS.ID_34, "Могилевская область, Другие города"] 
         
    }
}

const subStatesMinskayaSwitch = (action)=>{

    switch (action) {
        case 's_05_Минская область':
            return [KUFAR_TAXONOMY_IDS.ID_5, "", "Минская область"]  

        case 's_05_Минский район':
            return [KUFAR_TAXONOMY_IDS.ID_5, KUFAR_TAXONOMY_IDS.ID_142, "Минская область, Минский район"]
        case 's_05_Березино':
            return [KUFAR_TAXONOMY_IDS.ID_5, KUFAR_TAXONOMY_IDS.ID_91, "Минская область, Березино"]
        case 's_05_Борисов':
            return [KUFAR_TAXONOMY_IDS.ID_5, KUFAR_TAXONOMY_IDS.ID_15, "Минская область, Борисов"]
        case 's_05_Вилейка':
            return [KUFAR_TAXONOMY_IDS.ID_5, KUFAR_TAXONOMY_IDS.ID_92, "Минская область, Вилейка"]
        case 's_05_Воложин':
            return [KUFAR_TAXONOMY_IDS.ID_5, KUFAR_TAXONOMY_IDS.ID_93, "Минская область, Воложин"]
        case 's_05_Дзержинск':
            return [KUFAR_TAXONOMY_IDS.ID_5, KUFAR_TAXONOMY_IDS.ID_94, "Минская область, Дзержинск"]
        case 's_05_Жодино':
            return [KUFAR_TAXONOMY_IDS.ID_5, KUFAR_TAXONOMY_IDS.ID_44, "Минская область, Жодино"] 
        case 's_05_Заславль':
            return [KUFAR_TAXONOMY_IDS.ID_5, KUFAR_TAXONOMY_IDS.ID_143, "Минская область, Заславль"]  
        case 's_05_Клецк':
            return [KUFAR_TAXONOMY_IDS.ID_5, KUFAR_TAXONOMY_IDS.ID_95, "Минская область, Клецк"]
        case 's_05_Копыль':
            return [KUFAR_TAXONOMY_IDS.ID_5, KUFAR_TAXONOMY_IDS.ID_96, "Минская область, Копыль"]
        case 's_05_Крупки':
            return [KUFAR_TAXONOMY_IDS.ID_5, KUFAR_TAXONOMY_IDS.ID_97, "Минская область, Крупки"]
        case 's_05_Логойск':
            return [KUFAR_TAXONOMY_IDS.ID_5, KUFAR_TAXONOMY_IDS.ID_98, "Минская область, Логойск"]
        case 's_05_Любань':
            return [KUFAR_TAXONOMY_IDS.ID_5, KUFAR_TAXONOMY_IDS.ID_99, "Минская область, Любань"]  
        case 's_05_Марьина Горка':
            return [KUFAR_TAXONOMY_IDS.ID_5, KUFAR_TAXONOMY_IDS.ID_122, "Минская область, Марьина Горка"]  
        case 's_05_Молодечно':
            return [KUFAR_TAXONOMY_IDS.ID_5, KUFAR_TAXONOMY_IDS.ID_16, "Минская область, Молодечно"]
        case 's_05_Мядель':
            return [KUFAR_TAXONOMY_IDS.ID_5, KUFAR_TAXONOMY_IDS.ID_100, "Минская область, Мядель"]
        case 's_05_Несвиж':
            return [KUFAR_TAXONOMY_IDS.ID_5, KUFAR_TAXONOMY_IDS.ID_101, "Минская область, Несвиж"]
        case 's_05_Руденск':
            return [KUFAR_TAXONOMY_IDS.ID_5, KUFAR_TAXONOMY_IDS.ID_145, "Минская область, Руденск"]  
        case 's_05_Слуцк':
            return [KUFAR_TAXONOMY_IDS.ID_5, KUFAR_TAXONOMY_IDS.ID_17, "Минская область, Слуцк"]   
        case 's_05_Смолевичи':
            return [KUFAR_TAXONOMY_IDS.ID_5, KUFAR_TAXONOMY_IDS.ID_102, "Минская область, Смолевичи"]
        case 's_05_Солигорск':
            return [KUFAR_TAXONOMY_IDS.ID_5, KUFAR_TAXONOMY_IDS.ID_45, "Минская область, Солигорск"]
        case 's_05_Старые Дороги':
            return [KUFAR_TAXONOMY_IDS.ID_5, KUFAR_TAXONOMY_IDS.ID_103, "Минская область, Старые Дороги"]
        case 's_05_Столбцы':
            return [KUFAR_TAXONOMY_IDS.ID_5, KUFAR_TAXONOMY_IDS.ID_104, "Минская область, Столбцы"]
        case 's_05_Узда':
            return [KUFAR_TAXONOMY_IDS.ID_5, KUFAR_TAXONOMY_IDS.ID_105, "Минская область, Узда"]  
        case 's_05_Фаниполь':
            return [KUFAR_TAXONOMY_IDS.ID_5, KUFAR_TAXONOMY_IDS.ID_144, "Минская область, Фаниполь"]   
        case 's_05_Червень':
            return [KUFAR_TAXONOMY_IDS.ID_5, KUFAR_TAXONOMY_IDS.ID_106, "Минская область, Червень"]
        case 's_05_Другие города':
            return [KUFAR_TAXONOMY_IDS.ID_5, KUFAR_TAXONOMY_IDS.ID_35, "Минская область, Другие города"]             
    }
}

const subStatesVitebskayaSwitch = (action)=>{

    switch (action) {
        case 's_06_Витебская область':
            return [KUFAR_TAXONOMY_IDS.ID_6, "", "Витебская область"]
        case 's_06_Витебск':
            return [KUFAR_TAXONOMY_IDS.ID_6, KUFAR_TAXONOMY_IDS.ID_18, "Витебская область, Витебск"]
        case 's_06_Бешенковичи':
            return [KUFAR_TAXONOMY_IDS.ID_6, KUFAR_TAXONOMY_IDS.ID_125, "Витебская область, Бешенковичи"]
        case 's_06_Барань':
            return [KUFAR_TAXONOMY_IDS.ID_6, KUFAR_TAXONOMY_IDS.ID_107, "Витебская область, Барань"]
        case 's_06_Браслав':
            return [KUFAR_TAXONOMY_IDS.ID_6, KUFAR_TAXONOMY_IDS.ID_108, "Витебская область, Браслав"]
        case 's_06_Верхнедвинск':
            return [KUFAR_TAXONOMY_IDS.ID_6, KUFAR_TAXONOMY_IDS.ID_109, "Витебская область, Верхнедвинск"]
        case 's_06_Глубокое':
            return [KUFAR_TAXONOMY_IDS.ID_6, KUFAR_TAXONOMY_IDS.ID_110, "Витебская область, Глубокое"]
        case 's_06_Городок':
            return [KUFAR_TAXONOMY_IDS.ID_6, KUFAR_TAXONOMY_IDS.ID_111, "Витебская область, Городок"]
        case 's_06_Докшицы':
            return [KUFAR_TAXONOMY_IDS.ID_6, KUFAR_TAXONOMY_IDS.ID_112, "Витебская область, Докшицы"]  
        case 's_06_Дубровно':
            return [KUFAR_TAXONOMY_IDS.ID_6, KUFAR_TAXONOMY_IDS.ID_113, "Витебская область, Дубровно"]  
        case 's_06_Лепель':
            return [KUFAR_TAXONOMY_IDS.ID_6, KUFAR_TAXONOMY_IDS.ID_114, "Витебская область, Лепель"]
        case 's_06_Лиозно':
            return [KUFAR_TAXONOMY_IDS.ID_6, KUFAR_TAXONOMY_IDS.ID_115, "Витебская область, Лиозно"]
        case 's_06_Миоры':
            return [KUFAR_TAXONOMY_IDS.ID_6, KUFAR_TAXONOMY_IDS.ID_116, "Витебская область, Миоры"]
        case 's_06_Новолукомль':
            return [KUFAR_TAXONOMY_IDS.ID_6, KUFAR_TAXONOMY_IDS.ID_117, "Витебская область, Новолукомль"]
        case 's_06_Новополоцк':
            return [KUFAR_TAXONOMY_IDS.ID_6, KUFAR_TAXONOMY_IDS.ID_46, "Витебская область, Новополоцк"]  
        case 's_06_Орша':
            return [KUFAR_TAXONOMY_IDS.ID_6, KUFAR_TAXONOMY_IDS.ID_19, "Витебская область, Орша"]  
        case 's_06_Полоцк':
            return [KUFAR_TAXONOMY_IDS.ID_6, KUFAR_TAXONOMY_IDS.ID_20, "Витебская область, Полоцк"]
        case 's_06_Поставы':
            return [KUFAR_TAXONOMY_IDS.ID_6, KUFAR_TAXONOMY_IDS.ID_47, "Витебская область, Поставы"]
        case 's_06_Россоны':
            return [KUFAR_TAXONOMY_IDS.ID_6, KUFAR_TAXONOMY_IDS.ID_118, "Витебская область, Россоны"]
        case 's_06_Сенно':
            return [KUFAR_TAXONOMY_IDS.ID_6, KUFAR_TAXONOMY_IDS.ID_119, "Витебская область, Сенно"]  
        case 's_06_Толочин':
            return [KUFAR_TAXONOMY_IDS.ID_6, KUFAR_TAXONOMY_IDS.ID_120, "Витебская область, Толочин"]   
        case 's_06_Ушачи':
            return [KUFAR_TAXONOMY_IDS.ID_6, KUFAR_TAXONOMY_IDS.ID_126, "Витебская область, Ушачи"]
        case 's_06_Чашники':
            return [KUFAR_TAXONOMY_IDS.ID_6, KUFAR_TAXONOMY_IDS.ID_121, "Витебская область, Чашники"]
        case 's_06_Шарковщина':
            return [KUFAR_TAXONOMY_IDS.ID_6, KUFAR_TAXONOMY_IDS.ID_127, "Витебская область, Шарковщина"]
        case 's_06_Шумилино':
            return [KUFAR_TAXONOMY_IDS.ID_6, KUFAR_TAXONOMY_IDS.ID_124, "Витебская область, Шумилино"]
        case 's_06_Другие города':
            return [KUFAR_TAXONOMY_IDS.ID_6, KUFAR_TAXONOMY_IDS.ID_36, "Витебская область, Другие города"]            
    }
}


module.exports = {
    categoriesSwitch,
    subCategories_01_Switch,
    subCategories_02_Switch,
    subCategories_03_Switch,
    subCategories_04_Switch,
    subCategories_05_Switch,
    subCategories_06_Switch,
    subCategories_07_Switch,
    subCategories_08_Switch,
    subCategories_09_Switch,
    subCategories_10_Switch,
    subCategories_11_Switch,
    subCategories_12_Switch,
    subCategories_13_Switch,
    subCategories_14_Switch,
    subCategories_15_Switch,
    subCategories_16_Switch,
    subCategories_17_Switch,
    subCategories_18_Switch,
    subCategories_19_Switch,
    subCategories_20_Switch,
    subCategories_21_Switch,

    statesSwitch,
    subStatesMinskSwitch,
    subStatesBrestskayaSwitch,
    subStatesGomelskayaSwitch,
    subStatesGrodnenskayaSwitch,
    subStatesMogilevskayaSwitch,
    subStatesMinskayaSwitch,
    subStatesVitebskayaSwitch
};























