#pragma once

#include "User.h"
#include "ExperienceTableMath.h"

class CExperienceTable
{
public:

	CExperienceTable();

	~CExperienceTable();

	void Load(const char* path);

	int GetExperienceRate(LPOBJ lpObj);

private:

	std::vector<EXPERIENCE_TABLE_INFO> m_ExperienceTableInfo;
};

extern CExperienceTable gExperienceTable;
