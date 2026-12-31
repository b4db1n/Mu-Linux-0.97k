#pragma once
#include <cstddef>
#include <cstdint>
#include <cstdio>
#include <cstring>

// Display rules for the top-center monster target nameplate. Header-only so the
// standalone unit tests can cover formatting and visibility without the client
// globals.
namespace TargetPlate
{
constexpr char Ellipsis[] = "...";

// A monster target plate is shown for a hovered/selected monster while idle, or
// whenever the MU Helper owns a valid active target (even while Attacking != -1).
inline bool ShouldShow(bool active, int kind, bool attacking, bool helperActiveTarget)
{
    return active && kind == 2 && (!attacking || helperActiveTarget);
}

// Entity name when present, otherwise the F3:E8 catalog monster name fallback.
inline const char* ResolveName(const char* entityName, const char* catalogName)
{
    if (entityName && *entityName) return entityName;
    if (catalogName && *catalogName) return catalogName;
    return "";
}

// Formats "<name> · Lv <level>" with a UTF-8 middle dot (U+00B7). The level
// suffix is omitted when the catalog has no level (0 or missing row). Returns
// the number of bytes written without the trailing NUL.
inline std::size_t FormatName(char* out, std::size_t capacity, const char* name, unsigned int level)
{
    if (!out || capacity == 0) return 0;
    out[0] = '\0';
    if (!name || !*name) return 0;
    const int written = level > 0
        ? std::snprintf(out, capacity, "%s \xC2\xB7 Lv %u", name, level)
        : std::snprintf(out, capacity, "%s", name);
    if (written < 0) {
        out[0] = '\0';
        return 0;
    }
    if (static_cast<std::size_t>(written) >= capacity) {
        out[capacity - 1] = '\0';
        return std::strlen(out);
    }
    return static_cast<std::size_t>(written);
}

// Formats a label that fits maxWidth. Long monster names are ellipsized on a
// UTF-8 boundary while preserving the " · Lv X" suffix; `measure` returns the
// rendered width of a NUL-terminated string.
template <class Measure>
std::size_t FormatFitted(char* out, std::size_t capacity, const char* name,
                         unsigned int level, int maxWidth, Measure measure)
{
    if (!out || capacity == 0) return 0;
    out[0] = '\0';
    if (!name || !*name) return 0;

    FormatName(out, capacity, name, level);
    if (maxWidth <= 0 || measure(out) <= maxWidth) return std::strlen(out);

    char suffix[32];
    suffix[0] = '\0';
    if (level > 0) std::snprintf(suffix, sizeof(suffix), " \xC2\xB7 Lv %u", level);
    const std::size_t suffixLen = std::strlen(suffix);
    const std::size_t ellipsisLen = std::strlen(Ellipsis);
    const std::size_t nameLen = std::strlen(name);

    auto writeCandidate = [&](std::size_t prefixLen, bool ellipsis) -> bool {
        const std::size_t tail = ellipsis ? ellipsisLen : 0;
        if (prefixLen + tail + suffixLen + 1 > capacity) return false;
        std::size_t pos = 0;
        if (prefixLen) { std::memcpy(out, name, prefixLen); pos += prefixLen; }
        if (ellipsis) { std::memcpy(out + pos, Ellipsis, ellipsisLen); pos += ellipsisLen; }
        if (suffixLen) { std::memcpy(out + pos, suffix, suffixLen); pos += suffixLen; }
        out[pos] = '\0';
        return measure(out) <= maxWidth;
    };

    const std::size_t reserved = ellipsisLen + suffixLen + 1;
    std::size_t prefix = nameLen;
    if (prefix + reserved > capacity)
        prefix = capacity > reserved ? capacity - reserved : 0;
    if (prefix > nameLen) prefix = nameLen;
    while (prefix > 0 && (static_cast<unsigned char>(name[prefix]) & 0xC0) == 0x80) --prefix;
    for (;;) {
        if (writeCandidate(prefix, true)) return std::strlen(out);
        if (prefix == 0) break;
        --prefix;
        while (prefix > 0 && (static_cast<unsigned char>(name[prefix]) & 0xC0) == 0x80) --prefix;
    }

    // Degenerate width: keep the level suffix or at least the ellipsis rather
    // than overflowing the plate.
    if (writeCandidate(0, false)) return std::strlen(out);
    if (ellipsisLen + 1 <= capacity) {
        std::memcpy(out, Ellipsis, ellipsisLen + 1);
        if (measure(out) <= maxWidth) return ellipsisLen;
    }
    out[0] = '\0';
    return 0;
}
} // namespace TargetPlate
