'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const constants = require('../constants');
const selectors = require('../telegramBtnCases');

test('Kufar categories and region/city selectors use centralized taxonomy identifiers', () => {
    const link = {};
    selectors.categoriesSwitch('c___Недвижимость', link);
    assert.equal(link.category, constants.KUFAR_TAXONOMY_IDS.ID_1000);
    assert.deepEqual(
        selectors.subCategories_01_Switch('с_01_Квартиры'),
        [constants.KUFAR_TAXONOMY_IDS.ID_1000, constants.KUFAR_TAXONOMY_IDS.ID_1010, 'Недвижимость, Квартиры']
    );
    assert.deepEqual(
        selectors.subStatesMinskSwitch('s_07_Центральный'),
        [constants.KUFAR_TAXONOMY_IDS.ID_7, constants.KUFAR_TAXONOMY_IDS.ID_22, 'Минск, Центральный']
    );
});
