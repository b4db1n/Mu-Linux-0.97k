#pragma once

#include <vector>

// Pure experience-rate table lookup extracted from CExperienceTable so it can
// be unit tested without the GameServer runtime. A bound of -1 means "any".
struct EXPERIENCE_TABLE_INFO
{
    int MinLevel;
    int MaxLevel;
    int MinReset;
    int MaxReset;
    int MinGrandReset;
    int MaxGrandReset;
    int ExperienceRate;
};

namespace ExperienceTableMath
{
inline bool Matches(const EXPERIENCE_TABLE_INFO& info, int level, int reset, int grandReset)
{
    if (info.MinLevel != -1 && info.MinLevel > level)
    {
        return false;
    }

    if (info.MaxLevel != -1 && info.MaxLevel < level)
    {
        return false;
    }

    if (info.MinReset != -1 && info.MinReset > reset)
    {
        return false;
    }

    if (info.MaxReset != -1 && info.MaxReset < reset)
    {
        return false;
    }

    if (info.MinGrandReset != -1 && info.MinGrandReset > grandReset)
    {
        return false;
    }

    if (info.MaxGrandReset != -1 && info.MaxGrandReset < grandReset)
    {
        return false;
    }

    return true;
}

inline int GetExperienceRate(const std::vector<EXPERIENCE_TABLE_INFO>& table, int level, int reset, int grandReset)
{
    for (const EXPERIENCE_TABLE_INFO& info : table)
    {
        if (Matches(info, level, reset, grandReset))
        {
            return info.ExperienceRate;
        }
    }

    return 100;
}
} // namespace ExperienceTableMath
