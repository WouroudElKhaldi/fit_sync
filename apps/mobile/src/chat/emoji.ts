/** The ones people use around training, most used first. */
export const EMOJI: [name: string, list: string][] = [
  ['Training', '💪 🏋️ 🏋️‍♀️ 🏃 🏃‍♀️ 🚴 🚴‍♀️ 🤸 🧘 🧘‍♀️ 🏊 🥊 🤾 ⛹️ 🧗 🚣 ⚽ 🏀 🎾 🏐 🔥 ⚡ 🎯 🏆 🥇 🥈 🥉 🏅 ⏱️ 📈 ✅ ❌ 💯 🆙 🔋 🪫'],
  ['Faces', '😀 😃 😄 😁 😅 😂 🤣 😊 😇 🙂 😉 😍 🥰 😘 😋 😎 🤩 🥳 😏 😌 😴 🥱 😮‍💨 😤 😩 😫 🥵 🥶 😵 🤯 😬 🙄 🤔 🤨 😐 😭 😢 😡 🤒 🤕 🤗 🤭 🫡 🫠 🤓 👻'],
  ['Hands', '👍 👎 👏 🙌 🫶 🤝 🙏 👊 ✊ 🤛 🤜 🤞 ✌️ 🤟 👌 🤌 👋 🤙 ☝️ 👉 👈 👇 👀 🧠 🦵 🦶 🫀 🫁'],
  ['Hearts', '❤️ 🧡 💛 💚 💙 💜 🤎 🖤 🤍 💕 💖 💗 💔 ❤️‍🔥 ❤️‍🩹 ✨ ⭐ 🌟 💫 🎉 🎊 🎁'],
  ['Food', '🍎 🍌 🍓 🫐 🥑 🥦 🥕 🍠 🍚 🍗 🥩 🍳 🥚 🐟 🧀 🥜 🥗 🍝 🍕 🍔 🍫 🍪 🎂 ☕ 🍵 🥤 💧 🧃'],
  ['Things', '☀️ 🌤️ 🌧️ ❄️ 🌙 🌈 🏠 🚗 ✈️ 🏖️ 📅 ⏰ 📍 📎 📷 🎧 🎵 💤 💊 🩹 👟 👕 🎒 🧴 🛏️ 📚 💻 📱'],
];
/** One to three emojis and nothing else: shown big. */
export const onlyEmoji = (text: string) => /^(?:\p{Extended_Pictographic}[\u{1F3FB}-\u{1F3FF}\uFE0F]*(?:\u200D\p{Extended_Pictographic}\uFE0F?)*\s*){1,3}$/u.test(text.trim());
