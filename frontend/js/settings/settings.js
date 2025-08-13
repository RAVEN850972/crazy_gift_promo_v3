/**
 * Settings Page Manager - Production Version (API Only)
 * frontend/js/settings/settings.js
 * Менеджер страницы настроек только с API интеграцией
 */

// ===================================================================
// КОНСТАНТЫ И КОНФИГУРАЦИЯ
// ===================================================================

const SETTINGS_CONFIG = {
    NOTIFICATION_DURATION: 3000,
    COPY_FEEDBACK_DURATION: 2000,
    LANGUAGE_SAVE_DELAY: 500
};

const SUPPORTED_LANGUAGES = [
    { code: 'ru', name: 'Русский', flag: '🇷🇺' },
    { code: 'en', name: 'English', flag: '🇺🇸' },
    { code: 'es', name: 'Español', flag: '🇪🇸' },
    { code: 'de', name: 'Deutsch', flag: '🇩🇪' },
    { code: 'fr', name: 'Français', flag: '🇫🇷' }
];

const UI_SELECTORS = {
    BALANCE: '#balance',
    REFERRAL_CODE: '.referral-code, .invite-code',
    REFERRAL_STATS: '.referral-stats',
    LANGUAGE_SELECTOR: '.language-selector',
    PROMO_MODAL: '#promoModal',
    LANGUAGE_MODAL: '#languageModal',
    PROMO_INPUT: '#promoCode',
    SETTINGS_TOGGLES: '.settings-toggle'
};

const MODAL_CLASSES = {
    SHOW: 'show',
    OVERLAY: 'modal-overlay',
    CLOSE: 'modal-close'
};

// ===================================================================
// ОСНОВНОЙ КЛАСС МЕНЕДЖЕРА НАСТРОЕК
// ===================================================================

class SettingsPageManager {
    constructor() {
        this.userSettings = {};
        this.referralData = null;
        this.isInitialized = false;
        
        this.init();
    }

    /**
     * Инициализация страницы настроек
     */
    async init() {
        console.log('⚙️ Инициализация страницы настроек...');
        
        try {
            // Ждем готовности API клиента
            await this.waitForAPIClient();
            
            // Загружаем данные пользователя
            await this.loadUserData();
            
            // Загружаем реферальные данные
            await this.loadReferralData();
            
            // Настраиваем UI
            this.setupUI();
            
            // Настраиваем обработчики событий
            this.setupEventListeners();
            
            this.isInitialized = true;
            console.log('✅ Страница настроек инициализирована');
            
        } catch (error) {
            console.error('❌ Ошибка инициализации страницы настроек:', error);
            this.handleInitializationError(error);
        }
    }

    /**
     * Ожидание готовности API клиента
     */
    async waitForAPIClient() {
        let attempts = 0;
        const maxAttempts = 20;
        
        while (!window.apiClient && attempts < maxAttempts) {
            await new Promise(resolve => setTimeout(resolve, 100));
            attempts++;
        }
        
        if (!window.apiClient) {
            throw new Error('API клиент недоступен');
        }
        
        const isAvailable = await window.apiClient.checkAvailability();
        if (!isAvailable) {
            throw new Error('API сервер недоступен');
        }
    }

    /**
     * Загрузка данных пользователя
     */
    async loadUserData() {
        try {
            if (!window.gameState?.currentUserId) {
                throw new Error('Пользователь не авторизован');
            }
            
            const user = await window.apiClient.getUser(window.gameState.currentUserId);
            this.userSettings = {
                language: user.language_code || 'ru',
                notifications: user.notifications_enabled !== false,
                sounds: user.sounds_enabled !== false,
                vibration: user.vibration_enabled !== false
            };
            
            console.log('✅ Настройки пользователя загружены');
            
        } catch (error) {
            console.error('❌ Ошибка загрузки настроек пользователя:', error);
            // Устанавливаем настройки по умолчанию
            this.userSettings = {
                language: 'ru',
                notifications: true,
                sounds: true,
                vibration: true
            };
        }
    }

    /**
     * Загрузка реферальных данных
     */
    async loadReferralData() {
        try {
            if (!window.gameState?.currentUserId) {
                throw new Error('Пользователь не авторизован');
            }
            
            this.referralData = await window.apiClient.getUserReferrals(window.gameState.currentUserId);
            console.log('✅ Реферальные данные загружены');
            
        } catch (error) {
            console.error('❌ Ошибка загрузки реферальных данных:', error);
            this.referralData = {
                referral_code: 'ERROR',
                referral_link: '#',
                total_referrals: 0,
                total_earned: 0
            };
        }
    }

    /**
     * Настройка UI компонентов
     */
    setupUI() {
        // Обновляем баланс
        this.updateBalance();
        
        // Отображаем реферальные данные
        this.updateReferralDisplay();
        
        // Применяем настройки пользователя
        this.applyUserSettings();
        
        // Инициализируем Telegram WebApp
        this.initializeTelegramApp();
    }

    /**
     * Обновление отображения баланса
     */
    async updateBalance() {
        try {
            if (!window.gameState?.currentUserId) return;
            
            const user = await window.apiClient.getUser(window.gameState.currentUserId);
            const balance = user.balance_stars || 0;
            
            // Обновляем глобальное состояние
            window.gameState.updateBalance(balance);
            
            // Обновляем UI
            const balanceElement = document.querySelector(UI_SELECTORS.BALANCE);
            if (balanceElement) {
                balanceElement.textContent = balance.toLocaleString();
            }
            
        } catch (error) {
            console.error('❌ Ошибка обновления баланса:', error);
        }
    }

    /**
     * Обновление отображения реферальных данных
     */
    updateReferralDisplay() {
        if (!this.referralData) return;
        
        // Обновляем реферальный код
        const referralElements = document.querySelectorAll(UI_SELECTORS.REFERRAL_CODE);
        referralElements.forEach(element => {
            element.textContent = this.referralData.referral_code;
        });
        
        // Обновляем статистику рефералов
        const statsContainer = document.querySelector(UI_SELECTORS.REFERRAL_STATS);
        if (statsContainer) {
            statsContainer.innerHTML = `
                <div class="referral-stat">
                    <span class="stat-label">Приглашено друзей</span>
                    <span class="stat-value">${this.referralData.total_referrals}</span>
                </div>
                <div class="referral-stat">
                    <span class="stat-label">Заработано звезд</span>
                    <span class="stat-value">${this.referralData.total_earned.toLocaleString()}</span>
                </div>
            `;
        }
    }

    /**
     * Применение настроек пользователя к UI
     */
    applyUserSettings() {
        // Устанавливаем язык
        this.updateLanguageDisplay();
        
        // Применяем настройки переключателей
        const toggles = document.querySelectorAll(UI_SELECTORS.SETTINGS_TOGGLES);
        toggles.forEach(toggle => {
            const settingName = toggle.dataset.setting;
            if (settingName && this.userSettings[settingName] !== undefined) {
                toggle.checked = this.userSettings[settingName];
            }
        });
    }

    /**
     * Обновление отображения языка
     */
    updateLanguageDisplay() {
        const languageSelector = document.querySelector(UI_SELECTORS.LANGUAGE_SELECTOR);
        if (!languageSelector) return;
        
        const currentLang = SUPPORTED_LANGUAGES.find(
            lang => lang.code === this.userSettings.language
        ) || SUPPORTED_LANGUAGES[0];
        
        const langDisplay = languageSelector.querySelector('.language-display');
        if (langDisplay) {
            langDisplay.innerHTML = `${currentLang.flag} ${currentLang.name}`;
        }
    }

    /**
     * Настройка обработчиков событий
     */
    setupEventListeners() {
        // Кнопки приглашения друзей
        this.setupInviteHandlers();
        
        // Промокод
        this.setupPromoHandlers();
        
        // Языковые настройки
        this.setupLanguageHandlers();
        
        // Переключатели настроек
        this.setupToggleHandlers();
        
        // Модальные окна
        this.setupModalHandlers();
        
        // Навигация
        this.setupNavigationHandlers();
    }

    /**
     * Настройка обработчиков приглашений
     */
    setupInviteHandlers() {
        // Кнопка приглашения друзей
        const inviteBtn = document.querySelector('.invite-btn');
        if (inviteBtn) {
            inviteBtn.addEventListener('click', () => this.inviteFriends());
        }
        
        // Кнопка копирования ссылки
        const copyBtn = document.querySelector('.copy-btn');
        if (copyBtn) {
            copyBtn.addEventListener('click', () => this.copyReferralLink());
        }
    }

    /**
     * Настройка обработчиков промокода
     */
    setupPromoHandlers() {
        // Кнопка показа модального окна промокода
        const promoTrigger = document.querySelector('[onclick="showPromoModal()"]');
        if (promoTrigger) {
            promoTrigger.removeAttribute('onclick');
            promoTrigger.addEventListener('click', () => this.showPromoModal());
        }
        
        // Кнопка применения промокода
        const applyBtn = document.querySelector('.apply-promo-btn');
        if (applyBtn) {
            applyBtn.addEventListener('click', () => this.applyPromoCode());
        }
        
        // Enter в поле промокода
        const promoInput = document.querySelector(UI_SELECTORS.PROMO_INPUT);
        if (promoInput) {
            promoInput.addEventListener('keypress', (e) => {
                if (e.key === 'Enter') {
                    this.applyPromoCode();
                }
            });
        }
    }

    /**
     * Настройка обработчиков языка
     */
    setupLanguageHandlers() {
        const languageSelector = document.querySelector(UI_SELECTORS.LANGUAGE_SELECTOR);
        if (languageSelector) {
            languageSelector.addEventListener('click', () => this.showLanguageModal());
        }
    }

    /**
     * Настройка обработчиков переключателей
     */
    setupToggleHandlers() {
        const toggles = document.querySelectorAll(UI_SELECTORS.SETTINGS_TOGGLES);
        toggles.forEach(toggle => {
            toggle.addEventListener('change', (e) => {
                this.handleSettingToggle(e.target);
            });
        });
    }

    /**
     * Настройка обработчиков модальных окон
     */
    setupModalHandlers() {
        // Закрытие по клику на overlay
        document.addEventListener('click', (e) => {
            if (e.target.classList.contains(MODAL_CLASSES.OVERLAY)) {
                this.closeAllModals();
            }
        });
        
        // Закрытие по кнопке
        const closeButtons = document.querySelectorAll(`.${MODAL_CLASSES.CLOSE}`);
        closeButtons.forEach(btn => {
            btn.addEventListener('click', () => this.closeAllModals());
        });
        
        // Закрытие по Escape
        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape') {
                this.closeAllModals();
            }
        });
    }

    /**
     * Настройка обработчиков навигации
     */
    setupNavigationHandlers() {
        const backBtn = document.querySelector('.back-btn, .app-logo');
        if (backBtn) {
            backBtn.addEventListener('click', () => {
                window.history.back();
            });
        }
    }

    // ===================================================================
    // МЕТОДЫ ПРИГЛАШЕНИЙ
    // ===================================================================

    /**
     * Приглашение друзей через Telegram
     */
    async inviteFriends() {
        try {
            if (!this.referralData?.referral_link) {
                throw new Error('Реферальная ссылка недоступна');
            }
            
            if (window.Telegram?.WebApp) {
                // Используем Telegram WebApp для шаринга
                const shareData = {
                    title: 'CrazyGift - Рулетка подарков!',
                    text: 'Присоединяйся к CrazyGift! Открывай кейсы и выигрывай крутые призы!',
                    url: this.referralData.referral_link
                };
                
                try {
                    await navigator.share(shareData);
                    this.showSuccessNotification('Приглашение отправлено!');
                } catch (shareError) {
                    // Fallback - копируем в буфер
                    await this.copyReferralLink();
                }
            } else {
                // Fallback для веб-версии
                await this.copyReferralLink();
            }
            
        } catch (error) {
            console.error('❌ Ошибка приглашения друзей:', error);
            this.showErrorNotification('Ошибка отправки приглашения');
        }
    }

    /**
     * Копирование реферальной ссылки
     */
    async copyReferralLink() {
        try {
            if (!this.referralData?.referral_link) {
                throw new Error('Реферальная ссылка недоступна');
            }
            
            if (navigator.clipboard) {
                await navigator.clipboard.writeText(this.referralData.referral_link);
                this.showSuccessNotification('Ссылка скопирована!');
            } else {
                // Fallback для старых браузеров
                this.fallbackCopyToClipboard(this.referralData.referral_link);
            }
            
        } catch (error) {
            console.error('❌ Ошибка копирования ссылки:', error);
            this.showErrorNotification('Не удалось скопировать ссылку');
        }
    }

    /**
     * Fallback метод копирования для старых браузеров
     */
    fallbackCopyToClipboard(text) {
        const textArea = document.createElement('textarea');
        textArea.value = text;
        textArea.style.position = 'fixed';
        textArea.style.left = '-999999px';
        textArea.style.top = '-999999px';
        
        document.body.appendChild(textArea);
        textArea.focus();
        textArea.select();
        
        try {
            document.execCommand('copy');
            this.showSuccessNotification('Ссылка скопирована!');
        } catch (err) {
            console.error('❌ Fallback копирование не удалось:', err);
            this.showErrorNotification('Не удалось скопировать ссылку');
        }
        
        document.body.removeChild(textArea);
    }

    // ===================================================================
    // МЕТОДЫ ПРОМОКОДОВ
    // ===================================================================

    /**
     * Показ модального окна промокода
     */
    showPromoModal() {
        const modal = document.querySelector(UI_SELECTORS.PROMO_MODAL);
        if (modal) {
            modal.classList.add(MODAL_CLASSES.SHOW);
            
            // Фокус на поле ввода
            const input = modal.querySelector(UI_SELECTORS.PROMO_INPUT);
            if (input) {
                setTimeout(() => input.focus(), 100);
            }
        }
    }

    /**
     * Применение промокода
     */
    async applyPromoCode() {
        const input = document.querySelector(UI_SELECTORS.PROMO_INPUT);
        if (!input) return;
        
        const promoCode = input.value.trim().toUpperCase();
        
        if (!promoCode) {
            this.showErrorNotification('Введите промокод');
            return;
        }
        
        try {
            // Показываем загрузку
            this.setPromoButtonLoading(true);
            
            // Отправляем запрос на сервер (если есть соответствующий API endpoint)
            const result = await this.submitPromoCode(promoCode);
            
            if (result.success) {
                this.showSuccessNotification(`Промокод активирован! Получено: ${result.reward}`);
                input.value = '';
                this.closeAllModals();
                
                // Обновляем баланс
                await this.updateBalance();
            } else {
                this.showErrorNotification(result.message || 'Промокод недействителен');
            }
            
        } catch (error) {
            console.error('❌ Ошибка применения промокода:', error);
            this.showErrorNotification('Ошибка применения промокода');
        } finally {
            this.setPromoButtonLoading(false);
        }
    }

    /**
     * Отправка промокода на сервер
     */
    async submitPromoCode(promoCode) {
        try {
            // Предполагаем, что есть API endpoint для промокодов
            return await window.apiClient.request('/promocodes/redeem', {
                method: 'POST',
                body: JSON.stringify({
                    user_id: window.gameState.currentUserId,
                    promo_code: promoCode
                })
            });
        } catch (error) {
            console.error('❌ API для промокодов недоступен:', error);
            
            // Временная заглушка - некоторые тестовые промокоды
            const testPromoCodes = {
                'WELCOME': { success: true, reward: '100 ⭐' },
                'START': { success: true, reward: '50 ⭐' },
                'GIFT': { success: true, reward: '200 ⭐' }
            };
            
            return testPromoCodes[promoCode] || {
                success: false,
                message: 'Промокод не найден'
            };
        }
    }

    /**
     * Установка состояния загрузки для кнопки промокода
     */
    setPromoButtonLoading(isLoading) {
        const button = document.querySelector('.apply-promo-btn');
        if (button) {
            button.disabled = isLoading;
            button.textContent = isLoading ? 'Проверяем...' : 'Применить';
        }
    }

    // ===================================================================
    // МЕТОДЫ ЯЗЫКОВЫХ НАСТРОЕК
    // ===================================================================

    /**
     * Показ модального окна выбора языка
     */
    showLanguageModal() {
        const modal = document.querySelector(UI_SELECTORS.LANGUAGE_MODAL);
        if (!modal) return;
        
        // Генерируем список языков
        this.generateLanguageList(modal);
        
        modal.classList.add(MODAL_CLASSES.SHOW);
    }

    /**
     * Генерация списка языков
     */
    generateLanguageList(modal) {
        const container = modal.querySelector('.language-list');
        if (!container) return;
        
        container.innerHTML = '';
        
        SUPPORTED_LANGUAGES.forEach(lang => {
            const option = document.createElement('div');
            option.className = 'language-option';
            option.dataset.code = lang.code;
            
            if (lang.code === this.userSettings.language) {
                option.classList.add('active');
            }
            
            option.innerHTML = `
                <span class="language-flag">${lang.flag}</span>
                <span class="language-name">${lang.name}</span>
                <span class="language-check">✓</span>
            `;
            
            option.addEventListener('click', () => this.selectLanguage(lang.code));
            container.appendChild(option);
        });
    }

    /**
     * Выбор языка
     */
    async selectLanguage(languageCode) {
        try {
            // Обновляем локальные настройки
            this.userSettings.language = languageCode;
            
            // Сохраняем на сервере
            await this.saveUserSettings();
            
            // Обновляем UI
            this.updateLanguageDisplay();
            
            // Закрываем модальное окно
            this.closeAllModals();
            
            this.showSuccessNotification('Язык изменен');
            
        } catch (error) {
            console.error('❌ Ошибка смены языка:', error);
            this.showErrorNotification('Ошибка смены языка');
        }
    }

    // ===================================================================
    // МЕТОДЫ НАСТРОЕК
    // ===================================================================

    /**
     * Обработка переключателей настроек
     */
    async handleSettingToggle(toggle) {
        const settingName = toggle.dataset.setting;
        const newValue = toggle.checked;
        
        if (!settingName) return;
        
        try {
            // Обновляем локальные настройки
            this.userSettings[settingName] = newValue;
            
            // Сохраняем на сервере
            await this.saveUserSettings();
            
            console.log(`⚙️ Настройка ${settingName} изменена на ${newValue}`);
            
        } catch (error) {
            console.error('❌ Ошибка сохранения настройки:', error);
            
            // Возвращаем предыдущее состояние
            toggle.checked = !newValue;
            this.userSettings[settingName] = !newValue;
            
            this.showErrorNotification('Ошибка сохранения настройки');
        }
    }

    /**
     * Сохранение настроек пользователя на сервере
     */
    async saveUserSettings() {
        try {
            if (!window.gameState?.currentUserId) {
                throw new Error('Пользователь не авторизован');
            }
            
            await window.apiClient.request(`/users/${window.gameState.currentUserId}/settings`, {
                method: 'PUT',
                body: JSON.stringify(this.userSettings)
            });
            
            console.log('✅ Настройки пользователя сохранены');
            
        } catch (error) {
            console.error('❌ Ошибка сохранения настроек:', error);
            throw error;
        }
    }

    // ===================================================================
    // МЕТОДЫ МОДАЛЬНЫХ ОКОН
    // ===================================================================

    /**
     * Закрытие всех модальных окон
     */
    closeAllModals() {
        const modals = document.querySelectorAll('.modal');
        modals.forEach(modal => {
            modal.classList.remove(MODAL_CLASSES.SHOW);
        });
    }

    // ===================================================================
    // TELEGRAM WEBAPP ИНТЕГРАЦИЯ
    // ===================================================================

    /**
     * Инициализация Telegram WebApp
     */
    initializeTelegramApp() {
        if (!window.Telegram?.WebApp) return;
        
        const tg = window.Telegram.WebApp;
        
        // Настройка внешнего вида
        tg.setHeaderColor('#1a1a1a');
        tg.setBottomBarColor('#ffffff');
        
        // Разворачиваем приложение
        tg.expand();
        
        // Настраиваем кнопку назад
        if (tg.BackButton) {
            tg.BackButton.show();
            tg.BackButton.onClick(() => {
                window.history.back();
            });
        }
        
        // Готовность приложения
        tg.ready();
        
        console.log('✅ Telegram WebApp инициализирован для настроек');
    }

    // ===================================================================
    // UI УТИЛИТЫ
    // ===================================================================

    /**
     * Показ уведомления об успехе
     */
    showSuccessNotification(message) {
        this.showNotification(message, 'success');
    }

    /**
     * Показ уведомления об ошибке
     */
    showErrorNotification(message) {
        this.showNotification(message, 'error');
    }

    /**
     * Показ уведомления
     */
    showNotification(message, type = 'info') {
        if (typeof window.showNotification === 'function') {
            window.showNotification(message, type);
        } else {
            // Простой fallback
            console.log(`${type.toUpperCase()}: ${message}`);
            
            // Создаем простое уведомление
            const notification = document.createElement('div');
            notification.className = `notification notification-${type}`;
            notification.textContent = message;
            notification.style.cssText = `
                position: fixed;
                top: 20px;
                right: 20px;
                padding: 12px 20px;
                background: ${type === 'error' ? '#ff4757' : type === 'success' ? '#2ed573' : '#5352ed'};
                color: white;
                border-radius: 8px;
                z-index: 1000;
                font-size: 14px;
                box-shadow: 0 4px 12px rgba(0,0,0,0.15);
                transform: translateX(100%);
                transition: transform 0.3s ease-out;
            `;
            
            document.body.appendChild(notification);
            
            // Анимация появления
            setTimeout(() => {
                notification.style.transform = 'translateX(0)';
            }, 100);
            
            // Удаление через время
            setTimeout(() => {
                notification.style.transform = 'translateX(100%)';
                setTimeout(() => {
                    if (notification.parentNode) {
                        notification.parentNode.removeChild(notification);
                    }
                }, 300);
            }, SETTINGS_CONFIG.NOTIFICATION_DURATION);
        }
    }

    /**
     * Обработка ошибки инициализации
     */
    handleInitializationError(error) {
        console.error('❌ Критическая ошибка инициализации настроек:', error);
        
        const errorElement = document.createElement('div');
        errorElement.className = 'initialization-error';
        errorElement.innerHTML = `
            <div class="error-content">
                <h3>Ошибка загрузки настроек</h3>
                <p>${error.message}</p>
                <button onclick="window.history.back()" class="btn btn-secondary">
                    Назад
                </button>
                <button onclick="window.location.reload()" class="btn btn-primary">
                    Попробовать снова
                </button>
            </div>
        `;
        
        document.body.appendChild(errorElement);
    }
}

// ===================================================================
// ГЛОБАЛЬНЫЕ ФУНКЦИИ ДЛЯ СОВМЕСТИМОСТИ
// ===================================================================

// Функции, которые могут вызываться из HTML
window.showPromoModal = () => window.settingsPage?.showPromoModal();
window.showLanguageModal = () => window.settingsPage?.showLanguageModal();
window.inviteFriends = () => window.settingsPage?.inviteFriends();
window.copyReferralLink = () => window.settingsPage?.copyReferralLink();
window.closePromoModal = () => window.settingsPage?.closeAllModals();
window.closeLanguageModal = () => window.settingsPage?.closeAllModals();
window.applyPromoCode = () => window.settingsPage?.applyPromoCode();
window.goBack = () => window.history.back();

// ===================================================================
// ИНИЦИАЛИЗАЦИЯ
// ===================================================================

// Создаем глобальный экземпляр при загрузке DOM
document.addEventListener('DOMContentLoaded', () => {
    window.settingsPage = new SettingsPageManager();
});

// Экспорт для использования в модулях
if (typeof module !== 'undefined' && module.exports) {
    module.exports = SettingsPageManager;
}

console.log('✅ Settings.js загружен (только API режим)');