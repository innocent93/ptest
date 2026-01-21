/**
 * Utility Module - Contains all shared, reusable functions
 * Follows DRY principle by centralizing common logic
 */

class Utils {
    /**
     * Random integer generator with min-max range
     * @param {number} min - Minimum value (inclusive)
     * @param {number} max - Maximum value (inclusive)
     * @returns {number} Random integer in range
     */
    static getRandomInt(min, max) {
        return Math.floor(Math.random() * (max - min + 1)) + min;
    }

    /**
     * Extract cookie value by name
     * @param {string} name - Cookie name
     * @returns {string|null} Cookie value or null if not found
     */
    static getCookie(name) {
        if (!document.cookie || document.cookie === "") {
            return null;
        }

        const cookies = document.cookie.split(";");
        for (let i = 0; i < cookies.length; i++) {
            const cookie = jQuery.trim(cookies[i]);
            if (cookie.substring(0, name.length + 1) === name + "=") {
                return decodeURIComponent(cookie.substring(name.length + 1));
            }
        }
        return null;
    }

    /**
     * Create event and dispatch it on element
     * @param {HTMLElement} element - Target element
     * @param {string} eventType - Event type (e.g., 'change', 'click')
     */
    static dispatchEvent(element, eventType = 'change') {
        const event = document.createEvent('HTMLEvents');
        event.initEvent(eventType, true, false);
        element.dispatchEvent(event);
    }

    /**
     * Find all elements with specific role attribute
     * @param {string} role - Role value to search for
     * @returns {HTMLElement[]} Array of elements with role
     */
    static findElementsByRole(role) {
        const elements = [];
        const allElements = document.querySelectorAll(`[role="${role}"]`);
        return Array.from(allElements);
    }

    /**
     * Find dialog elements on page
     * @returns {HTMLElement[]} Array of dialog elements
     */
    static findDialogs() {
        return this.findElementsByRole('dialog');
    }

    /**
     * Scroll element to bottom
     * @param {HTMLElement} element - Element to scroll
     * @param {number} amount - Scroll amount (default: 1e10 for large amounts)
     */
    static scrollElement(element, amount = 1e10) {
        if (element) {
            element.scrollTop += amount;
        }
    }

    /**
     * Sleep/delay execution
     * @param {number} ms - Milliseconds to delay
     * @returns {Promise} Promise that resolves after delay
     */
    static sleep(ms) {
        return new Promise(resolve => setTimeout(resolve, ms));
    }

    /**
     * Check if string contains any of provided substrings
     * @param {string} text - Text to search
     * @param {string[]} searchTerms - Terms to search for
     * @returns {boolean} True if any term found
     */
    static containsAny(text, searchTerms) {
        return searchTerms.some(term => text.toLowerCase().includes(term.toLowerCase()));
    }

    /**
     * Extract username from various text formats
     * @param {string} text - Source text
     * @returns {string} Extracted username
     */
    static extractUsername(text) {
        if (!text) return "";
        
        const patterns = [
            { match: "Foto del perfil de ", replacement: "" },
            { match: "s Profilbild", replacement: "" },
            { match: "Photo de profil de ", replacement: "" },
            { match: "Immagine del profilo di ", replacement: "" }
        ];

        let result = text;
        patterns.forEach(p => {
            result = result.split(p.match).join(p.replacement);
        });
        return result.split("'")[0];
    }

    /**
     * Parse template string with variables
     * @param {string} template - Template with {var|option1|option2} format
     * @returns {string} Parsed string with random selection
     */
    static parseTemplate(template) {
        const regex = /{([^{}]+?)}/;
        let result = template;
        let match;

        while ((match = regex.exec(result)) !== null) {
            if (match[1]) {
                const options = match[1].split("|");
                const selected = options[Math.floor(Math.random() * options.length)];
                result = result.replace(match[0], selected);
            }
        }
        return result;
    }

    /**
     * Check if element contains text (case-insensitive)
     * @param {HTMLElement} element - Element to check
     * @param {string} text - Text to search for
     * @returns {boolean} True if found
     */
    static elementContainsText(element, text) {
        return element && element.innerText && element.innerText.toLowerCase().includes(text.toLowerCase());
    }

    /**
     * Find first element by tag that contains text
     * @param {string} tag - HTML tag name
     * @param {string|string[]} texts - Text(s) to search for
     * @returns {HTMLElement|null} First matching element or null
     */
    static findElementByText(tag, texts) {
        const textArray = Array.isArray(texts) ? texts : [texts];
        const elements = document.getElementsByTagName(tag);
        
        for (let i = 0; i < elements.length; i++) {
            if (this.elementContainsText(elements[i], textArray)) {
                return elements[i];
            }
        }
        return null;
    }

    /**
     * Click element if it exists
     * @param {HTMLElement} element - Element to click
     * @returns {boolean} True if clicked
     */
    static clickElement(element) {
        if (element) {
            element.click();
            return true;
        }
        return false;
    }

    /**
     * Get value from nested object
     * @param {object} obj - Object to traverse
     * @param {string} path - Path like 'a.b.c'
     * @param {*} defaultValue - Default if not found
     * @returns {*} Value at path or defaultValue
     */
    static getNestedValue(obj, path, defaultValue = undefined) {
        const parts = path.split('.');
        let current = obj;
        
        for (const part of parts) {
            if (current && typeof current === 'object' && part in current) {
                current = current[part];
            } else {
                return defaultValue;
            }
        }
        return current;
    }

    /**
     * Generate delay times for human-like behavior
     * @param {object} options - Configuration for delays
     * @returns {object} Object with multiple delay times
     */
    static generateRandomDelays(options = {}) {
        const {
            minShort = 1000,
            maxShort = 2500,
            minMedium = 1800,
            maxMedium = 9000,
            minLong = 8500,
            maxLong = 12500
        } = options;

        return {
            short1: this.getRandomInt(minShort, maxShort),
            short2: this.getRandomInt(minShort, maxShort),
            short3: this.getRandomInt(minShort, maxShort),
            short4: this.getRandomInt(minShort, maxShort),
            medium1: this.getRandomInt(minMedium, maxMedium),
            medium2: this.getRandomInt(minMedium, maxMedium),
            medium3: this.getRandomInt(minMedium, maxMedium),
            medium4: this.getRandomInt(minMedium, maxMedium),
            long: this.getRandomInt(minLong, maxLong)
        };
    }
}
