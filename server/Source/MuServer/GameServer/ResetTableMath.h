#pragma once

#include <vector>

// Account-level width of RESET_TABLE_INFO; ResetTable.h static_asserts that it
// matches MAX_ACCOUNT_LEVEL.
inline constexpr int RESET_TABLE_ACCOUNT_LEVELS = 4;

// Pure reset-table math extracted from CResetTable so it can be unit tested
// without the GameServer runtime.
struct RESET_TABLE_INFO
{
    int MinReset;
    int MaxReset;
    int Level[RESET_TABLE_ACCOUNT_LEVELS];
    int Money[RESET_TABLE_ACCOUNT_LEVELS];
    int Point[RESET_TABLE_ACCOUNT_LEVELS];
};

namespace ResetTableMath
{
inline int ResolveLevel(const std::vector<RESET_TABLE_INFO>& table, int reset, int accountLevel, int fallback)
{
    const int nextReset = reset + 1;

    for (const RESET_TABLE_INFO& info : table)
    {
        if (nextReset >= info.MinReset && nextReset <= info.MaxReset)
        {
            return info.Level[accountLevel] == -1 ? fallback : info.Level[accountLevel];
        }
    }

    return fallback;
}

inline int ResolveMoney(const std::vector<RESET_TABLE_INFO>& table, int reset, int accountLevel, int fallback)
{
    const int nextReset = reset + 1;

    for (const RESET_TABLE_INFO& info : table)
    {
        if (nextReset >= info.MinReset && nextReset <= info.MaxReset)
        {
            return info.Money[accountLevel] == -1 ? fallback : info.Money[accountLevel];
        }
    }

    return fallback;
}

inline int ResolvePoint(const std::vector<RESET_TABLE_INFO>& table, int resetCount, int accountLevel, int fallback)
{
    int point = 0;

    for (int n = 1; n <= resetCount; n++)
    {
        int addPoint = fallback;

        for (const RESET_TABLE_INFO& info : table)
        {
            if (n >= info.MinReset && n <= info.MaxReset)
            {
                addPoint = info.Point[accountLevel] == -1 ? fallback : info.Point[accountLevel];
                break;
            }
        }

        point += addPoint;
    }

    return point;
}
} // namespace ResetTableMath
