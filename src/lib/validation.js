import { MIN_PHOTOS } from './config.js'

const COORD = /^-?\d{1,3}(\.\d+)?$/

/** Returns { field: message } for everything the surveyor still has to answer. */
export function validate(form) {
  const e = {}
  if (!form.surveyorName.trim()) e.surveyorName = 'Please enter the surveyor name.'
  if (!form.visitDate) e.visitDate = 'Please set the date of the visit.'
  if (!form.visitTime) e.visitTime = 'Please set the time of the visit.'
  if (!form.surveyWeek) e.surveyWeek = 'Please choose the survey week.'
  if (!form.locationType) e.locationType = 'Please choose Listed or Additional.'

  if (form.locationType === 'Listed') {
    if (!form.gvpNo) e.gvpNo = 'Please pick a location from the list.'
    if (!form.pointShifted) e.pointShifted = 'Please say whether the point has shifted.'
    if (form.pointShifted === 'Yes') {
      if (!COORD.test(String(form.newLat).trim())) e.newLat = 'Enter the new latitude, e.g. 28.682057.'
      if (!COORD.test(String(form.newLng).trim())) e.newLng = 'Enter the new longitude, e.g. 77.041375.'
    }
  }

  if (form.locationType === 'Additional') {
    if (!form.placeName.trim()) e.placeName = 'Please name the place or a landmark.'
    if (!COORD.test(String(form.lat).trim())) e.lat = 'Enter the latitude, e.g. 28.682057.'
    if (!COORD.test(String(form.lng).trim())) e.lng = 'Enter the longitude, e.g. 77.041375.'
  }

  if (!form.wasteAccumulation) e.wasteAccumulation = 'Required.'
  if (!form.wasteBurning) e.wasteBurning = 'Required.'
  if (!form.cctvInstalled) e.cctvInstalled = 'Required.'
  if (form.cctvInstalled === 'Yes' && !form.cctvWorking) e.cctvWorking = 'Required.'
  if (showVisibleChange(form) && !form.visibleChange) e.visibleChange = 'Required.'
  if (!form.correctiveAction) e.correctiveAction = 'Required.'
  if (form.photos.length < MIN_PHOTOS) e.photos = `Please add at least ${MIN_PHOTOS} photo.`
  return e
}

/** Field 12 is asked only in Week 2, and only for a location on the list. */
export function showVisibleChange(form) {
  return form.locationType === 'Listed' && form.surveyWeek === 'Week 2'
}

export const FIELD_LABELS = {
  surveyorName: 'Surveyor name', visitDate: 'Date of visit', visitTime: 'Time of visit',
  surveyWeek: 'Survey week', locationType: 'Location type', gvpNo: 'Location',
  pointShifted: 'Point shifted', newLat: 'New latitude', newLng: 'New longitude',
  placeName: 'Place or landmark', lat: 'Latitude', lng: 'Longitude',
  wasteAccumulation: 'Waste accumulation', wasteBurning: 'Waste burning',
  cctvInstalled: 'CCTV installed', cctvWorking: 'CCTV working',
  visibleChange: 'Visible change', correctiveAction: 'Corrective action', photos: 'Photos'
}
