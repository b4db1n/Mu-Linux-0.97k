#include "stdafx.h"
#include "ExperienceTable.h"
#include "ReadScript.h"
#include "Util.h"

CExperienceTable gExperienceTable;

CExperienceTable::CExperienceTable()
{
	this->m_ExperienceTableInfo.clear();
}

CExperienceTable::~CExperienceTable()
{

}

void CExperienceTable::Load(const char* path)
{
	CReadScript* lpReadScript = new CReadScript;

	if (lpReadScript == NULL)
	{
		ErrorMessageBox(READ_SCRIPT_ALLOC_ERROR, path);

		return;
	}

	if (!lpReadScript->Load(path))
	{
		ErrorMessageBox(READ_SCRIPT_FILE_ERROR, path);

		delete lpReadScript;

		return;
	}

	this->m_ExperienceTableInfo.clear();

	try
	{
		eTokenResult token;

		while (true)
		{
			token = lpReadScript->GetToken();

			if (token == TOKEN_END || token == TOKEN_END_SECTION)
			{
				break;
			}

			EXPERIENCE_TABLE_INFO info;

			info.MinLevel = lpReadScript->GetNumber();

			info.MaxLevel = lpReadScript->GetAsNumber();

			info.MinReset = lpReadScript->GetAsNumber();

			info.MaxReset = lpReadScript->GetAsNumber();

			info.MinGrandReset = lpReadScript->GetAsNumber();

			info.MaxGrandReset = lpReadScript->GetAsNumber();

			info.ExperienceRate = lpReadScript->GetAsNumber();

			this->m_ExperienceTableInfo.push_back(info);
		}
	}
	catch (...)
	{
		ErrorMessageBox(lpReadScript->GetError());
	}

	delete lpReadScript;
}

int CExperienceTable::GetExperienceRate(LPOBJ lpObj)
{
	return ExperienceTableMath::GetExperienceRate(this->m_ExperienceTableInfo, lpObj->Level, lpObj->Reset, lpObj->GrandReset);
}
