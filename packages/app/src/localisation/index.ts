import { getLocales } from "expo-localization"
import i18n from "i18next"
import { initReactI18next } from "react-i18next"

import deDE from "./locales/de-DE.json"
import enGB from "./locales/en-GB.json"

i18n.use(initReactI18next).init({
  resources: {
    en: { translation: enGB },
    de: { translation: deDE },
  },
  lng: getLocales()[0].languageCode ?? "en-GB",
  interpolation: {
    escapeValue: false,
  },
  keySeparator: false,
})

export default i18n
