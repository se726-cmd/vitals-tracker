import dayjs from 'dayjs';

export function isInvalidDateRange(startDate, endDate) {
  return Boolean(startDate && endDate && dayjs(startDate).isAfter(dayjs(endDate), 'day'));
}

export function filterReadingsByDate(readings, startDate, endDate) {
  if (isInvalidDateRange(startDate, endDate)) return [];

  const start = startDate ? dayjs(startDate).startOf('day').valueOf() : null;
  const end = endDate ? dayjs(endDate).endOf('day').valueOf() : null;
  return readings.filter((reading) => {
    const timeTaken = dayjs(reading.time_taken).valueOf();
    return (start === null || timeTaken >= start) && (end === null || timeTaken <= end);
  });
}

export function formatReadingTimestamp(value) {
  return dayjs(value).format('MMM D, YYYY, h:mm A');
}

export function formatShortDate(value) {
  return dayjs(value).format('MMM D');
}
