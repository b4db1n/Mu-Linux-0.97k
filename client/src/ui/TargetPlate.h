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
// A monster target plate is shown for a hovered/selected monster while idle, or
// whenever the MU Helper owns a valid active target (even while Attacking != -1).
inline bool ShouldShow(bool active, int kind, bool attacking, bool helperActiveTarget)
{
    return active && kind == 2 && (!attacking || helperActiveTarget);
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
} // namespace TargetPlate
