import { createHash } from "crypto";

export const cx = (...classNames) => classNames.filter(Boolean).join(" ");

export const isValidEmail = (email) => {
  const emailRegex = /^[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}$/i;
  return emailRegex.test(email);
};

export const generateCodeChallenge = async () => {
  // Generate a code challenge from the code verifier
  const codeVerifier =
    process.env.NEXT_PUBLIC_MERCADO_LIBRE_CHALLENGE.toString("hex");
  const codeChallengeSha256 = createHash("sha256")
    .update(codeVerifier)
    .digest("hex");

  return codeChallengeSha256;
};

export function removeUndefinedAndPageKeys(obj) {
  // Iterate through each key in the object
  for (const key in obj) {
    // Check if the value of the current key is undefined or if the key is 'page'
    if (obj[key] === undefined || key === "page") {
      // If it is undefined or the key is 'page', delete the key from the object
      delete obj[key];
    }
  }
  // Return the modified object
  return obj;
}

export function generateUrlSafeTitle(title) {
  // Convert the title to lowercase and replace spaces with dashes
  let urlSafeTitle = title.toLowerCase().replace(/\s+/g, "-");

  // Remove special characters and non-alphanumeric characters
  urlSafeTitle = urlSafeTitle.replace(/[^\w-]+/g, "");

  return urlSafeTitle;
}

export const isValidPhone = (phone) => {
  const phoneRegex = /^(\+\d{2}\s?)?(\d{3}[-\s]?\d{3}[-\s]?\d{4})$/;
  return phoneRegex.test(phone);
};

export const sortBlogs = (blogs) => {
  return blogs.slice().sort((a, b) => {
    const dateA = new Date(a.createdAt);
    const dateB = new Date(b.createdAt);

    // Compare dates in descending order
    if (dateA > dateB) {
      return -1;
    } else if (dateA < dateB) {
      return 1;
    } else {
      return 0;
    }
  });
};

export const calculatePercentage = (oldPrice, price) => {
  return !!parseFloat(price) && !!parseFloat(oldPrice)
    ? (100 - (oldPrice / price) * 100).toFixed(0)
    : 0;
};

export const getPriceQueryParams = (queryParams, key, value) => {
  const hasValueInParam = queryParams.has(key);

  if (value && hasValueInParam) {
    queryParams.set(key, value);
  } else if (value) {
    queryParams.append(key, value);
  } else if (hasValueInParam) {
    queryParams.delete(key);
  }
  return queryParams;
};

export function newCSTDate() {
  // Create a Date object from the given string
  const currentDate = new Date();
  // Adjust the date object to the Central Standard Time (CST) time zone
  const cstOffset = -6 * 60 * 60 * 1000; // CST is UTC-6
  const cstDateTime = new Date(currentDate.getTime() + cstOffset);

  return cstDateTime;
}

export function cstDateTime() {
  // Create a Date object from the given string
  const currentDate = new Date();
  let cstTime;
  let cstDate;
  if (process.env.NODE_ENV === "development") {
    // Adjust the date object to the Central Standard Time (CST) time zone
    const cstOffset = -6 * 60 * 60 * 1000; // CST is UTC-6
    cstTime = new Date(currentDate.getTime() + cstOffset);
    cstDate = cstTime.toLocaleString("en-US", {
      timeZone: "America/Mexico_City",
    });
  }

  if (process.env.NODE_ENV === "production") {
    cstTime = new Date(currentDate.getTime());
    cstDate = cstTime.toLocaleString("en-US", {
      timeZone: "America/Mexico_City",
    });
  }

  return cstDate;
}

export function formatSpanishDate(inputDate) {
  // Use the centralized Mexico City date formatter
  return formatMexicoCityDate(inputDate, { time: true, date: true });
}

export function formatCorteDate(inputDate) {
  // Use the centralized Mexico City date formatter - date only
  return formatMexicoCityDate(inputDate, { time: false, date: true });
}

export function formatSimpleDate(inputDate) {
  // Use the centralized Mexico City date formatter - date only, short format
  return formatMexicoCityDate(inputDate, {
    time: false,
    date: true,
    short: true,
  });
}

export function cstDateTimeClient() {
  // Create a Date object from the given string
  const date = new Date();

  return date;
}
export function formatDate(dateTimeString) {
  // Format date only in Mexico City timezone
  return formatMexicoCityDate(dateTimeString, { time: false, date: true });
}

export function formatTime(dateTimeString) {
  // Format time only in Mexico City timezone
  return formatMexicoCityDate(dateTimeString, { time: true, date: false });
}

export function getTotalFromItems(orderItems) {
  // Use reduce to sum up the 'total' field
  const totalAmount = orderItems?.reduce(
    (acc, orderItem) => acc + orderItem.quantity * orderItem.price,
    0,
  );

  return totalAmount;
}

export function getQuantitiesFromItems(orderItems) {
  // Use reduce to sum up the 'quantity' fields
  const totalQuantity = orderItems.reduce((sum, obj) => sum + obj.quantity, 0);
  return totalQuantity;
}

export function getOrderItemsQuantities(orderItems) {
  // Use reduce to sum up the 'quantity' fields
  const totalQuantity = orderItems?.reduce((sum, obj) => sum + obj.quantity, 0);
  return totalQuantity;
}

export const getCookiesName = () => {
  let cookieName = "";

  if (process.env.NODE_ENV === "development") {
    cookieName = "next-auth.csrf-token";
  }

  if (process.env.NODE_ENV === "production") {
    cookieName = "__Host-next-auth.csrf-token";
  }

  return cookieName;
};

export const getSessionCookiesName = () => {
  let cookieName = "";

  if (process.env.NODE_ENV === "development") {
    cookieName = "next-auth.session-token";
  }

  if (process.env.NODE_ENV === "production") {
    cookieName = "__Secure-next-auth.session-token";
  }

  return cookieName;
};

function getRandomChar(charset) {
  const randomIndex = Math.floor(Math.random() * charset.length);
  return charset.charAt(randomIndex);
}

export function generateRandomPassword(length) {
  const lowercaseChars = "abcdefghijklmnopqrstuvwxyz";
  const uppercaseChars = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
  const numberChars = "0123456789";
  const specialChars = "!@#$%&*-_=+";

  let password = "";

  // Ensure at least one character from each category
  password += getRandomChar(lowercaseChars);
  password += getRandomChar(uppercaseChars);
  password += getRandomChar(numberChars);
  password += getRandomChar(specialChars);

  // Fill the remaining length with random characters
  for (let i = 4; i < length; i++) {
    const randomIndex = Math.floor(
      Math.random() *
        (lowercaseChars.length +
          uppercaseChars.length +
          numberChars.length +
          specialChars.length),
    );
    const randomChar =
      randomIndex < lowercaseChars.length
        ? lowercaseChars.charAt(randomIndex)
        : randomIndex < lowercaseChars.length + uppercaseChars.length
          ? uppercaseChars.charAt(randomIndex - lowercaseChars.length)
          : randomIndex <
              lowercaseChars.length + uppercaseChars.length + numberChars.length
            ? numberChars.charAt(
                randomIndex - lowercaseChars.length - uppercaseChars.length,
              )
            : specialChars.charAt(
                randomIndex -
                  lowercaseChars.length -
                  uppercaseChars.length -
                  numberChars.length,
              );
    password += randomChar;
  }

  // Shuffle the password to make the order random
  password = password
    .split("")
    .sort(() => Math.random() - 0.5)
    .join("");

  return password;
}

export function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Format date/time for Mexico City timezone (America/Mexico_City)
 * This is the centralized utility for all user-facing dates
 *
 * @param {Date|string} date - The date to format
 * @param {Object} options - Format options
 * @param {boolean} options.time - Include time (default: true)
 * @param {boolean} options.date - Include date (default: true)
 * @param {boolean} options.short - Use short format (default: false)
 * @returns {string} Formatted date string in Mexico City time
 */
export function formatMexicoCityDate(date, options = {}) {
  if (!date) return "";

  const dateObj = typeof date === "string" ? new Date(date) : date;
  if (isNaN(dateObj.getTime())) return "";

  const timeZone = "America/Mexico_City";
  const { time = true, date: showDate = true, short = false } = options;

  try {
    if (showDate && time) {
      // Full date and time
      if (short) {
        return dateObj.toLocaleString("es-MX", {
          timeZone,
          year: "numeric",
          month: "2-digit",
          day: "2-digit",
          hour: "2-digit",
          minute: "2-digit",
        });
      }
      return dateObj.toLocaleString("es-MX", { timeZone });
    } else if (showDate) {
      // Date only
      if (short) {
        return dateObj.toLocaleDateString("es-MX", {
          timeZone,
          year: "numeric",
          month: "2-digit",
          day: "2-digit",
        });
      }
      return dateObj.toLocaleDateString("es-MX", {
        timeZone,
        year: "numeric",
        month: "long",
        day: "numeric",
      });
    } else if (time) {
      // Time only
      return dateObj.toLocaleTimeString("es-MX", {
        timeZone,
        hour: "2-digit",
        minute: "2-digit",
      });
    }
  } catch (error) {
    console.warn("Error formatting Mexico City date:", error);
    return dateObj.toString();
  }

  return "";
}
