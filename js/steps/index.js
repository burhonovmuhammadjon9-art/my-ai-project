// Список шагов. Номер в списке = клавиша.
// Новый шаг: файл stepN.js с функцией (world) => {}, которая дополняет мир
// или заменяет его слои, и одна строка здесь. Старые файлы шагов не трогаем.
import step0 from './step0.js';
import step1 from './step1.js';
import step2 from './step2.js';
import step3 from './step3.js';
import step4 from './step4.js';
import step5 from './step5.js';
import step6 from './step6.js';

export const STEPS = [step0, step1, step2, step3, step4, step5, step6];
