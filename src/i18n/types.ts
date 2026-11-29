import type {
  FamilyAgeGroup,
  FamilySensitivity,
  PollutantReading,
} from '../types/artech';
import type { AiChatErrorCode } from '../services/aiChatClient';
import type { AiConversationStorageError } from '../types/aiChat';

export type Language =
  | 'en'
  | 'hi'
  | 'gu'
  | 'bn'
  | 'mr'
  | 'ta'
  | 'te'
  | 'kn'
  | 'ml'
  | 'pa'
  | 'or'
  | 'as'
  | 'ur';

export interface TranslationDictionary {
  app: {
    brand: string;
    documentTitle: string;
    subtitle: string;
    stageBadge: string;
    languageToggle: string;
    languageSelectorLabel: string;
    languageStorageError: string;
    mainNavigation: string;
    dashboardNavigation: string;
    familyNavigation: string;
    assistantNavigation: string;
  };
  chat: {
    title: string;
    subtitle: string;
    assistantName: string;
    userName: string;
    newChat: string;
    showHistory: string;
    hideHistory: string;
    historyTitle: string;
    emptyHistory: string;
    storageErrors: Record<AiConversationStorageError, string>;
    emptyTitle: string;
    emptyDescription: string;
    suggestedQuestionsTitle: string;
    suggestions: readonly [string, string, string, string];
    suggestionLabels: readonly [string, string, string, string];
    inputLabel: string;
    placeholder: string;
    send: string;
    sending: string;
    retry: string;
    currentDataNotice: string;
    aqiContextNotice: string;
    characterCount: string;
    errorTitle: string;
    errors: Record<AiChatErrorCode, string>;
  };
  location: {
    search: {
      placeholder: string;
      button: string;
      searching: string;
      useGps: string;
      locating: string;
      gpsSeparateHint: string;
      regionLabel: string;
      inputLabel: string;
      retry: string;
    };
    results: {
      noResults: string;
      exactMatchesTitle: string;
      similarMatchesTitle: string;
      ambiguousHint: string;
      selectLocationHint: string;
      recoveredHeading: string;
      exact: string;
      recovered: string;
      similar: string;
      ambiguous: string;
      placeType: string;
      villageLocality: string;
      state: string;
      district: string;
      subdistrict: string;
      country: string;
      coordinates: string;
      source: string;
      recordId: string;
      attributions: string;
    };
    selected: {
      searched: string;
      dashboardSelected: string;
      exactMatch: string;
      recoveredMatch: string;
      similarMatch: string;
      currentGpsLocation: string;
    };
    errors: {
      gpsUnsupported: string;
      gpsDenied: string;
      minimumQuery: string;
      searchFailed: string;
    };
  };
  dashboard: {
    common: {
      unavailable: string;
      loadingAqi: string;
      retry: string;
      initialLocationError: string;
      aqiLoadFailed: string;
      noHourlyData: string;
      aqiSummaryLabel: string;
      pollutantSectionLabel: string;
      forecastSectionLabel: string;
      disclosureSectionLabel: string;
    };
    aqi: {
      usLabel: string;
      europeanLabel: string;
      usScaleExplanation: string;
      europeanScaleExplanation: string;
      cpcbUnavailableTitle: string;
      cpcbUnavailableBody: string;
      cpcbReferenceLabel: string;
      categories: {
        good: string;
        satisfactory: string;
        moderate: string;
        poor: string;
        veryPoor: string;
        severe: string;
        fair: string;
        unhealthyForSensitiveGroups: string;
        unhealthy: string;
        veryUnhealthy: string;
        hazardous: string;
        extremelyPoor: string;
        unknown: string;
      };
    };
    pollutants: {
      title: string;
      sourceEstimate: string;
      names: Record<PollutantReading['code'], string>;
    };
    forecast: {
      title: string;
      badge: string;
      metricParticulate: string;
      metricIndices: string;
      legendPm25: string;
      legendPm10: string;
      legendUsAqi: string;
      legendEuropeanAqi: string;
    };
    disclosure: {
      modelBadge: string;
      sourceLabel: string;
      locationSourceLabel: string;
      dataTypeLabel: string;
      dataTypeDescription: string;
      updatedLabel: string;
      coordinatesLabel: string;
      gridLabel: string;
      idLabel: string;
      modelExplanation: string;
      cpcbExplanation: string;
      reliabilityUnavailable: string;
      reliabilityPartial: string;
      reliabilityOutsideIndia: string;
      reliabilityUnknown: string;
    };
  };
  family: {
    page: {
      eyebrow: string;
      title: string;
      description: string;
      addPreference: string;
      loading: string;
    };
    storage: {
      label: string;
      explanation: string;
      persistentOption: string;
      sessionOption: string;
      singularCount: string;
      pluralCount: string;
      clearSavedProfile: string;
      clearConfirmation: string;
      clearStorageErrorConfirmation: string;
      confirmClear: string;
      retry: string;
      errors: {
        storageErrorTitle: string;
        browserUnavailable: string;
        invalidKey: string;
        invalidJson: string;
        invalidStoredShape: string;
        blockedWrite: string;
        invalidWriteShape: string;
        readFailed: string;
        writeFailed: string;
        removeFailed: string;
        clearFailed: string;
        clearProfileFailed: string;
        copiedButNotRemoved: string;
        unknown: string;
      };
      notices: {
        saved: string;
        cleared: string;
        modeChanged: string;
        merged: string;
      };
    };
    form: {
      addAriaLabel: string;
      editAriaLabel: string;
      addTitle: string;
      editTitle: string;
      description: string;
      optionalLabel: string;
      labelPlaceholder: string;
      ageGroup: string;
      optional: string;
      noAgeGroup: string;
      ageGroups: Record<FamilyAgeGroup, string>;
      sensitivities: string;
      sensitivityNames: Record<FamilySensitivity, string>;
      labelTooLong: string;
      saveFailed: string;
      saving: string;
      addButton: string;
      saveButton: string;
      cancel: string;
    };
    cards: {
      emptyTitle: string;
      emptyDescription: string;
      addButton: string;
      defaultMember: string;
      ageGroupPrefix: string;
      noSensitivities: string;
      savedProfilesLabel: string;
      sensitivityListLabel: string;
      editMember: string;
      deleteMember: string;
      deleteConfirmation: string;
      confirmDelete: string;
      cancel: string;
    };
  };
  privacy: {
    center: {
      eyebrow: string;
      title: string;
      description: string;
      loading: string;
      statusLabel: string;
      statusUnset: string;
      statusAllowAi: string;
      statusAqiOnly: string;
      reviewInformation: string;
      chooseConsent: string;
      changeConsent: string;
      withdrawPermission: string;
      resetChoice: string;
      resetConfirmation: string;
      confirmReset: string;
      cancel: string;
      noPermissionActive: string;
      storageError: string;
      notices: {
        allowSaved: string;
        aqiOnlySaved: string;
        withdrawn: string;
        reset: string;
      };
    };
    modal: {
      eyebrow: string;
      title: string;
      familyLocal: string;
      noSendingNow: string;
      futureSharing: string;
      aqiOnlyExplanation: string;
      allowButton: string;
      aqiOnlyButton: string;
      footer: string;
      close: string;
      saveFailed: string;
    };
  };
}
