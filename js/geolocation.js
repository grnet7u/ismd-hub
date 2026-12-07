const errors = {
  1: 'Байршлын зөвшөөрөл хаалттай байна. Хаягийн мөрийн сайтын тохиргоонд Location → Allow сонгож, төхөөрөмжийн байршлын тохиргоог асаагаад дахин оролдоно уу.',
  2: 'Төхөөрөмж байршлаа тодорхойлж чадсангүй. Байршлын тохиргоогоо асаагаад дахин оролдоно уу.',
  3: 'Байршил тодорхойлох хугацаа дууслаа. GPS эсвэл Wi-Fi-гаа шалгаад дахин оролдоно уу.',
};

export function requestLocation() {
  return new Promise((resolve, reject) => {
    if (!globalThis.isSecureContext) {
      reject(new Error('Байршил шалгахад HTTPS холбоос шаардлагатай. ISMD Hub-ийн HTTPS сайтаас шинээр QR нээгээрэй.'));
      return;
    }
    const policy = document.permissionsPolicy || document.featurePolicy;
    if (policy && !policy.allowsFeature('geolocation')) {
      reject(new Error('Энэ цонхонд байршил авах эрх хаалттай. Холбоосоо Safari, Chrome эсвэл Edge дээр шууд нээгээрэй.'));
      return;
    }
    if (!navigator.geolocation) {
      reject(new Error('Энэ хөтөч байршил авах боломжгүй. Холбоосоо Safari, Chrome эсвэл Edge дээр нээгээрэй.'));
      return;
    }
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => resolve({ lat: coords.latitude, lng: coords.longitude, accuracy: coords.accuracy }),
      ({ code }) => reject(new Error(errors[code] || errors[2])),
      { enableHighAccuracy: true, timeout: 20000, maximumAge: 0 },
    );
  });
}
