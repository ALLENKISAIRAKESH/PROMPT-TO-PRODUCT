export interface EligibleParticipant {
  rollNo: string;
  name: string;
  dept: string;
  inFinal153: boolean;
  inAfternoon165: boolean;
  isLeader: boolean;
}

export interface EligibleTeam {
  teamCode: string;
  teamName: string;
  members: EligibleParticipant[];
}

// Strict eligible roster derived strictly from:
// Final_Present_List_153_PTP_2026 (153 presentees) U Afternoon_Presentees_165_PTP_2026 (165 presentees)
export const PRESENT_TEAMS_ROSTER: EligibleTeam[] = [
  {
    "teamCode": "HS-5817",
    "teamName": "Ayushman Bhava",
    "members": [
      {
        "rollNo": "247Y1A05V5",
        "name": "Varun Erabati",
        "dept": "CSE (C)",
        "inFinal153": true,
        "inAfternoon165": true,
        "isLeader": true
      },
      {
        "rollNo": "247Y1A05Q7",
        "name": "Hari Krishna N",
        "dept": "CSE (C)",
        "inFinal153": true,
        "inAfternoon165": true,
        "isLeader": false
      },
      {
        "rollNo": "247Y1A05R1",
        "name": "Prudhvi Raj Isa",
        "dept": "CSE (C)",
        "inFinal153": true,
        "inAfternoon165": true,
        "isLeader": false
      },
      {
        "rollNo": "247Y1A05R6",
        "name": "Mahidhar Bingi",
        "dept": "CSE (C)",
        "inFinal153": true,
        "inAfternoon165": true,
        "isLeader": false
      },
      {
        "rollNo": "247Y1A05U5",
        "name": "Shravan Kumar Girmaji",
        "dept": "CSE (C)",
        "inFinal153": true,
        "inAfternoon165": true,
        "isLeader": false
      }
    ]
  },
  {
    "teamCode": "HS-9315",
    "teamName": "Bhagat_Singh",
    "members": [
      {
        "rollNo": "247Y1A05B8",
        "name": "Abhinav Sai Bitavaram",
        "dept": "CSE (B)",
        "inFinal153": true,
        "inAfternoon165": true,
        "isLeader": true
      },
      {
        "rollNo": "247Y1A0599",
        "name": "SANDKATLAWAR SAIKIRAN",
        "dept": "CSE (B)",
        "inFinal153": true,
        "inAfternoon165": true,
        "isLeader": false
      },
      {
        "rollNo": "247Y1A05K6",
        "name": "MANOJ KUMAR GIROD",
        "dept": "CSE (B)",
        "inFinal153": true,
        "inAfternoon165": true,
        "isLeader": false
      },
      {
        "rollNo": "247Y1A05K7",
        "name": "MD FAIZ",
        "dept": "CSE (B)",
        "inFinal153": true,
        "inAfternoon165": true,
        "isLeader": false
      }
    ]
  },
  {
    "teamCode": "HS-2672",
    "teamName": "brainzyyy",
    "members": [
      {
        "rollNo": "247Y1A05F3",
        "name": "K. Rekha",
        "dept": "CSE (B)",
        "inFinal153": true,
        "inAfternoon165": true,
        "isLeader": true
      },
      {
        "rollNo": "247Y1A6752",
        "name": "K. Sohan",
        "dept": "CSD (A)",
        "inFinal153": true,
        "inAfternoon165": true,
        "isLeader": false
      },
      {
        "rollNo": "247Y1A6754",
        "name": "K. Sravya",
        "dept": "CSD (A)",
        "inFinal153": true,
        "inAfternoon165": true,
        "isLeader": false
      },
      {
        "rollNo": "247Y1A6759",
        "name": "Taran",
        "dept": "CSD",
        "inFinal153": false,
        "inAfternoon165": true,
        "isLeader": false
      }
    ]
  },
  {
    "teamCode": "HS-7573",
    "teamName": "Code Snippets",
    "members": [
      {
        "rollNo": "247Y1A6677",
        "name": "Dhivia Deshbhratar",
        "dept": "CSM (A)",
        "inFinal153": true,
        "inAfternoon165": true,
        "isLeader": true
      },
      {
        "rollNo": "247Y1A6671",
        "name": "K.Amrutha",
        "dept": "CSM (A)",
        "inFinal153": true,
        "inAfternoon165": true,
        "isLeader": false
      },
      {
        "rollNo": "247Y1A6678",
        "name": "K Bala Sravya",
        "dept": "CSM (A)",
        "inFinal153": true,
        "inAfternoon165": true,
        "isLeader": false
      },
      {
        "rollNo": "247Y1A6679",
        "name": "M Dhanusri",
        "dept": "CSM (A)",
        "inFinal153": true,
        "inAfternoon165": true,
        "isLeader": false
      },
      {
        "rollNo": "247Y1A6685",
        "name": "J Jahnavi",
        "dept": "CSM (A)",
        "inFinal153": true,
        "inAfternoon165": true,
        "isLeader": false
      }
    ]
  },
  {
    "teamCode": "HS-2865",
    "teamName": "Code Strom",
    "members": [
      {
        "rollNo": "247Y1A05T3",
        "name": "Priya Darshini",
        "dept": "CSE (C)",
        "inFinal153": true,
        "inAfternoon165": true,
        "isLeader": true
      },
      {
        "rollNo": "247Y1A05Q1",
        "name": "Bhargavi",
        "dept": "CSE (C)",
        "inFinal153": true,
        "inAfternoon165": true,
        "isLeader": false
      },
      {
        "rollNo": "247Y1A05Q9",
        "name": "Hasini",
        "dept": "CSE (C)",
        "inFinal153": true,
        "inAfternoon165": true,
        "isLeader": false
      },
      {
        "rollNo": "247Y1A05R0",
        "name": "Hema sri",
        "dept": "CSE (C)",
        "inFinal153": true,
        "inAfternoon165": true,
        "isLeader": false
      },
      {
        "rollNo": "247Y1A67A7",
        "name": "Sravani",
        "dept": "CSD (A)",
        "inFinal153": true,
        "inAfternoon165": true,
        "isLeader": false
      }
    ]
  },
  {
    "teamCode": "HS-7967",
    "teamName": "Code Taitans",
    "members": [
      {
        "rollNo": "247Y1A6764",
        "name": "K Yamini Sahiti",
        "dept": "CSD",
        "inFinal153": true,
        "inAfternoon165": true,
        "isLeader": true
      },
      {
        "rollNo": "247Y1A6704",
        "name": "B. Anu sri",
        "dept": "CSD",
        "inFinal153": true,
        "inAfternoon165": true,
        "isLeader": false
      },
      {
        "rollNo": "247Y1A6705",
        "name": "P Ashritha",
        "dept": "CSD",
        "inFinal153": true,
        "inAfternoon165": true,
        "isLeader": false
      },
      {
        "rollNo": "247Y1A6713",
        "name": "J Deekshitha",
        "dept": "CSD",
        "inFinal153": true,
        "inAfternoon165": true,
        "isLeader": false
      },
      {
        "rollNo": "247Y1A6733",
        "name": "R Nishitha",
        "dept": "CSD",
        "inFinal153": true,
        "inAfternoon165": true,
        "isLeader": false
      }
    ]
  },
  {
    "teamCode": "HS-3462",
    "teamName": "Cozy girls",
    "members": [
      {
        "rollNo": "247Y1A67B6",
        "name": "K. Tejasree",
        "dept": "CSD",
        "inFinal153": true,
        "inAfternoon165": true,
        "isLeader": true
      },
      {
        "rollNo": "247Y1A6768",
        "name": "P. Abhinaya",
        "dept": "CSD",
        "inFinal153": true,
        "inAfternoon165": true,
        "isLeader": false
      },
      {
        "rollNo": "247Y1A6799",
        "name": "Marri Rakshitha",
        "dept": "CSD (A)",
        "inFinal153": false,
        "inAfternoon165": true,
        "isLeader": false
      },
      {
        "rollNo": "247Y1A67B2",
        "name": "Ch. Srinithya",
        "dept": "CSD",
        "inFinal153": true,
        "inAfternoon165": true,
        "isLeader": false
      }
    ]
  },
  {
    "teamCode": "HS-2732",
    "teamName": "CropTech",
    "members": [
      {
        "rollNo": "247Y1A0419",
        "name": "Puriya Gayatri",
        "dept": "ECE (3A)",
        "inFinal153": false,
        "inAfternoon165": true,
        "isLeader": true
      },
      {
        "rollNo": "247Y1A0402",
        "name": "Kasaboyina Aishwarya",
        "dept": "ECE (3A)",
        "inFinal153": false,
        "inAfternoon165": true,
        "isLeader": false
      },
      {
        "rollNo": "247Y1A0423",
        "name": "Gavini Mahalakshmi",
        "dept": "ECE (3A)",
        "inFinal153": false,
        "inAfternoon165": true,
        "isLeader": false
      },
      {
        "rollNo": "247Y1A0450",
        "name": "G.Srilaxmi",
        "dept": "ECE (3A)",
        "inFinal153": false,
        "inAfternoon165": true,
        "isLeader": false
      }
    ]
  },
  {
    "teamCode": "HS-3172",
    "teamName": "Ctrl Freaks",
    "members": [
      {
        "rollNo": "257Y5A0502",
        "name": "Chikati Niharika",
        "dept": "CSE (C)",
        "inFinal153": true,
        "inAfternoon165": true,
        "isLeader": true
      },
      {
        "rollNo": "257Y5A0506",
        "name": "P.Shivasai",
        "dept": "CSE (C)",
        "inFinal153": true,
        "inAfternoon165": true,
        "isLeader": false
      },
      {
        "rollNo": "257Y5A0507",
        "name": "B.Rachana",
        "dept": "CSE (C)",
        "inFinal153": true,
        "inAfternoon165": true,
        "isLeader": false
      },
      {
        "rollNo": "257Y5A0520",
        "name": "Ch.Tejasri",
        "dept": "CSE (C)",
        "inFinal153": true,
        "inAfternoon165": true,
        "isLeader": false
      }
    ]
  },
  {
    "teamCode": "HS-1961",
    "teamName": "Epic",
    "members": [
      {
        "rollNo": "247Y1A6742",
        "name": "SHAIK RAMEEZ",
        "dept": "CSD (A)",
        "inFinal153": true,
        "inAfternoon165": true,
        "isLeader": true
      },
      {
        "rollNo": "247Y1A6719",
        "name": "MEDISHETTI HAVISH",
        "dept": "CSD (A)",
        "inFinal153": true,
        "inAfternoon165": true,
        "isLeader": false
      },
      {
        "rollNo": "247Y1A6723",
        "name": "GAJELLY JASON NOAH",
        "dept": "CSD (A)",
        "inFinal153": true,
        "inAfternoon165": true,
        "isLeader": false
      },
      {
        "rollNo": "247Y1A6732",
        "name": "CHERUKUPALLY NIKHIL",
        "dept": "CSD (A)",
        "inFinal153": true,
        "inAfternoon165": true,
        "isLeader": false
      },
      {
        "rollNo": "247Y1A6740",
        "name": "N. Pujith Kalyan",
        "dept": "CSD (A)",
        "inFinal153": true,
        "inAfternoon165": true,
        "isLeader": false
      }
    ]
  },
  {
    "teamCode": "HS-8139",
    "teamName": "FarmFusion",
    "members": [
      {
        "rollNo": "247Y1A6779",
        "name": "Gudala Divya sri",
        "dept": "CSD (A)",
        "inFinal153": true,
        "inAfternoon165": true,
        "isLeader": true
      },
      {
        "rollNo": "247Y1A67E8",
        "name": "J. LAVAKUMAR",
        "dept": "CSD (A)",
        "inFinal153": true,
        "inAfternoon165": true,
        "isLeader": false
      }
    ]
  },
  {
    "teamCode": "HS-3920",
    "teamName": "Future Forge",
    "members": [
      {
        "rollNo": "247Y1A05H0",
        "name": "B.Varshith",
        "dept": "CSE (B)",
        "inFinal153": true,
        "inAfternoon165": true,
        "isLeader": true
      },
      {
        "rollNo": "247Y1A05D8",
        "name": "B.Kranthivardhan",
        "dept": "CSE (B)",
        "inFinal153": true,
        "inAfternoon165": true,
        "isLeader": false
      },
      {
        "rollNo": "247Y1A05G7",
        "name": "G. Tharun",
        "dept": "CSE",
        "inFinal153": true,
        "inAfternoon165": true,
        "isLeader": false
      },
      {
        "rollNo": "247Y1A05G8",
        "name": "Vasista.Mandapati",
        "dept": "CSE (Pace B)",
        "inFinal153": true,
        "inAfternoon165": true,
        "isLeader": false
      },
      {
        "rollNo": "257Y5A0515",
        "name": "E.Mohan Goud",
        "dept": "CSE (C)",
        "inFinal153": true,
        "inAfternoon165": true,
        "isLeader": false
      }
    ]
  },
  {
    "teamCode": "HS-4241",
    "teamName": "Hack Attackers",
    "members": [
      {
        "rollNo": "247Y1A6793",
        "name": "VILASAGARAM NITHIN",
        "dept": "CSD",
        "inFinal153": true,
        "inAfternoon165": true,
        "isLeader": true
      },
      {
        "rollNo": "247Y1A6773",
        "name": "BADDAM ASHWITH REDDY",
        "dept": "CSD",
        "inFinal153": true,
        "inAfternoon165": true,
        "isLeader": false
      },
      {
        "rollNo": "247Y1A6781",
        "name": "CHIRRA HARSHA VARDHAN REDDY",
        "dept": "CSD",
        "inFinal153": true,
        "inAfternoon165": true,
        "isLeader": false
      },
      {
        "rollNo": "247Y1A67A3",
        "name": "GAVINOLLA SAINATH REDDY",
        "dept": "CSD",
        "inFinal153": true,
        "inAfternoon165": true,
        "isLeader": false
      },
      {
        "rollNo": "247Y1A67C5",
        "name": "GADE VENU",
        "dept": "CSD",
        "inFinal153": true,
        "inAfternoon165": true,
        "isLeader": false
      }
    ]
  },
  {
    "teamCode": "HS-1882",
    "teamName": "Hacknova",
    "members": [
      {
        "rollNo": "247Y1A6633",
        "name": "M.Navya sree",
        "dept": "CSM",
        "inFinal153": true,
        "inAfternoon165": true,
        "isLeader": true
      },
      {
        "rollNo": "247Y1A6637",
        "name": "C.PAVITHRA",
        "dept": "CSM",
        "inFinal153": true,
        "inAfternoon165": true,
        "isLeader": false
      }
    ]
  },
  {
    "teamCode": "HS-9843",
    "teamName": "Hexacore",
    "members": [
      {
        "rollNo": "247Y1A05A2",
        "name": "SHAIK ASIF",
        "dept": "CSE (B)",
        "inFinal153": true,
        "inAfternoon165": true,
        "isLeader": true
      },
      {
        "rollNo": "247Y1A05A0",
        "name": "SAI RAM",
        "dept": "CSE (B)",
        "inFinal153": true,
        "inAfternoon165": true,
        "isLeader": false
      },
      {
        "rollNo": "247Y1A05A3",
        "name": "MOOTHA SIDDU",
        "dept": "CSE (B)",
        "inFinal153": true,
        "inAfternoon165": true,
        "isLeader": false
      }
    ]
  },
  {
    "teamCode": "HS-1757",
    "teamName": "Hustle Hub",
    "members": [
      {
        "rollNo": "247Y1A6717",
        "name": "Ragula Hansika",
        "dept": "CSD",
        "inFinal153": true,
        "inAfternoon165": true,
        "isLeader": true
      },
      {
        "rollNo": "247Y1A6729",
        "name": "P.Nandha Kumari",
        "dept": "CSD (A)",
        "inFinal153": true,
        "inAfternoon165": true,
        "isLeader": false
      },
      {
        "rollNo": "247Y1A6730",
        "name": "PAMBALLA NANDINI",
        "dept": "CSD (A)",
        "inFinal153": true,
        "inAfternoon165": true,
        "isLeader": false
      }
    ]
  },
  {
    "teamCode": "HS-1960",
    "teamName": "Innovatex",
    "members": [
      {
        "rollNo": "247Y1A0453",
        "name": "Thota Thrisha",
        "dept": "ECE (A)",
        "inFinal153": false,
        "inAfternoon165": true,
        "isLeader": true
      },
      {
        "rollNo": "247Y1A0433",
        "name": "K Rimsy",
        "dept": "ECE (A)",
        "inFinal153": false,
        "inAfternoon165": true,
        "isLeader": false
      },
      {
        "rollNo": "247Y1A0451",
        "name": "M Swathika",
        "dept": "ECE (A)",
        "inFinal153": false,
        "inAfternoon165": true,
        "isLeader": false
      },
      {
        "rollNo": "247Y1A0466",
        "name": "Sheik Arshia Ansari",
        "dept": "ECE (A)",
        "inFinal153": false,
        "inAfternoon165": true,
        "isLeader": false
      }
    ]
  },
  {
    "teamCode": "HS-8329",
    "teamName": "Kainova",
    "members": [
      {
        "rollNo": "247Y1A6770",
        "name": "Akshaya N",
        "dept": "CSD (A)",
        "inFinal153": true,
        "inAfternoon165": true,
        "isLeader": true
      },
      {
        "rollNo": "247Y1A0468",
        "name": "Bunny",
        "dept": "ECE (A)",
        "inFinal153": true,
        "inAfternoon165": true,
        "isLeader": false
      },
      {
        "rollNo": "247Y1A6783",
        "name": "Jasmitha",
        "dept": "CSD (A)",
        "inFinal153": true,
        "inAfternoon165": true,
        "isLeader": false
      },
      {
        "rollNo": "247Y1A6790",
        "name": "Meghana",
        "dept": "CSD (A)",
        "inFinal153": true,
        "inAfternoon165": true,
        "isLeader": false
      },
      {
        "rollNo": "247Y1A6792",
        "name": "Nikitha",
        "dept": "CSD (A)",
        "inFinal153": true,
        "inAfternoon165": true,
        "isLeader": false
      }
    ]
  },
  {
    "teamCode": "HS-4439",
    "teamName": "Logic Legends",
    "members": [
      {
        "rollNo": "247Y1A05Q0",
        "name": "KUMMARI ASHOK",
        "dept": "CSE (C)",
        "inFinal153": true,
        "inAfternoon165": false,
        "isLeader": false
      }
    ]
  },
  {
    "teamCode": "HS-4735",
    "teamName": "Nexora",
    "members": [
      {
        "rollNo": "247Y1A05T0",
        "name": "T.Niharika",
        "dept": "CSE (C)",
        "inFinal153": true,
        "inAfternoon165": true,
        "isLeader": true
      },
      {
        "rollNo": "247Y1A05R7",
        "name": "Banoth Nandini",
        "dept": "CSE (C)",
        "inFinal153": true,
        "inAfternoon165": true,
        "isLeader": false
      },
      {
        "rollNo": "247Y1A05T5",
        "name": "R.Rishitha",
        "dept": "CSE (C)",
        "inFinal153": true,
        "inAfternoon165": true,
        "isLeader": false
      },
      {
        "rollNo": "247Y1A05V2",
        "name": "Syed jainap",
        "dept": "CSE (C)",
        "inFinal153": true,
        "inAfternoon165": true,
        "isLeader": false
      }
    ]
  },
  {
    "teamCode": "HS-3668",
    "teamName": "PromptX",
    "members": [
      {
        "rollNo": "247Y1A05A1",
        "name": "Golkonda Sanjana",
        "dept": "CSE",
        "inFinal153": true,
        "inAfternoon165": true,
        "isLeader": true
      },
      {
        "rollNo": "247Y1A05B0",
        "name": "E.Srujitha",
        "dept": "CSE",
        "inFinal153": true,
        "inAfternoon165": true,
        "isLeader": false
      },
      {
        "rollNo": "247Y1A05B3",
        "name": "Alishala Varsha",
        "dept": "CSE",
        "inFinal153": true,
        "inAfternoon165": true,
        "isLeader": false
      },
      {
        "rollNo": "247Y1A05B4",
        "name": "Gouti Veena Sri",
        "dept": "CSE",
        "inFinal153": true,
        "inAfternoon165": true,
        "isLeader": false
      }
    ]
  },
  {
    "teamCode": "HS-1805",
    "teamName": "QUADRA",
    "members": [
      {
        "rollNo": "247Y1A05B1",
        "name": "NIMMA REDDY SURYA TEJA REDDY",
        "dept": "CSE (B)",
        "inFinal153": true,
        "inAfternoon165": true,
        "isLeader": true
      },
      {
        "rollNo": "257Y5A0517",
        "name": "SATHVIKA",
        "dept": "CSE (C)",
        "inFinal153": true,
        "inAfternoon165": true,
        "isLeader": false
      },
      {
        "rollNo": "257Y5A0529",
        "name": "RITHIKA",
        "dept": "CSE (C)",
        "inFinal153": true,
        "inAfternoon165": true,
        "isLeader": false
      },
      {
        "rollNo": "257Y5A0530",
        "name": "V SIRI",
        "dept": "CSE (C)",
        "inFinal153": true,
        "inAfternoon165": true,
        "isLeader": false
      }
    ]
  },
  {
    "teamCode": "HS-3811",
    "teamName": "SparkX",
    "members": [
      {
        "rollNo": "247Y1A05F2",
        "name": "Rajini",
        "dept": "CSE (Pace B)",
        "inFinal153": true,
        "inAfternoon165": true,
        "isLeader": true
      },
      {
        "rollNo": "247Y1A05F5",
        "name": "Samanvi",
        "dept": "CSE (Pace B)",
        "inFinal153": true,
        "inAfternoon165": true,
        "isLeader": false
      },
      {
        "rollNo": "247Y1A05F9",
        "name": "P.Shalini",
        "dept": "CSE (Pace B)",
        "inFinal153": true,
        "inAfternoon165": true,
        "isLeader": false
      },
      {
        "rollNo": "247Y1A05H2",
        "name": "Vishnupriya",
        "dept": "CSS (Pace B)",
        "inFinal153": true,
        "inAfternoon165": true,
        "isLeader": false
      }
    ]
  },
  {
    "teamCode": "HS-8328",
    "teamName": "Speed up",
    "members": [
      {
        "rollNo": "247Y1A05L1",
        "name": "NAVANEETH",
        "dept": "CSE (B)",
        "inFinal153": true,
        "inAfternoon165": true,
        "isLeader": true
      },
      {
        "rollNo": "247Y1A05H6",
        "name": "KARNATI AKASH REDDY",
        "dept": "CSE (B)",
        "inFinal153": true,
        "inAfternoon165": true,
        "isLeader": false
      },
      {
        "rollNo": "247Y1A05N1",
        "name": "V NAVANEETH RAM",
        "dept": "CSE (C)",
        "inFinal153": true,
        "inAfternoon165": true,
        "isLeader": false
      },
      {
        "rollNo": "247Y1A05N2",
        "name": "J SRISHANTH",
        "dept": "CSE (C)",
        "inFinal153": true,
        "inAfternoon165": true,
        "isLeader": false
      },
      {
        "rollNo": "247Y1A05N8",
        "name": "vilas",
        "dept": "CSE (C)",
        "inFinal153": true,
        "inAfternoon165": true,
        "isLeader": false
      }
    ]
  },
  {
    "teamCode": "HS-5869",
    "teamName": "Syntax Error",
    "members": [
      {
        "rollNo": "247Y1A05P1",
        "name": "Yeshwanth Kommoji",
        "dept": "CSE (C)",
        "inFinal153": true,
        "inAfternoon165": true,
        "isLeader": true
      },
      {
        "rollNo": "247Y1A05M3",
        "name": "Ranga Sai praneeth",
        "dept": "CSE (B)",
        "inFinal153": true,
        "inAfternoon165": true,
        "isLeader": false
      },
      {
        "rollNo": "247Y1A05P0",
        "name": "Ramadurgam Vishnu Vardhan",
        "dept": "CSE (C)",
        "inFinal153": true,
        "inAfternoon165": true,
        "isLeader": false
      },
      {
        "rollNo": "257Y5A0519",
        "name": "Ayyori Rushikesh",
        "dept": "CSE (C)",
        "inFinal153": true,
        "inAfternoon165": true,
        "isLeader": false
      }
    ]
  },
  {
    "teamCode": "HS-2117",
    "teamName": "SYNTAX SQUAD",
    "members": [
      {
        "rollNo": "247Y1A6603",
        "name": "THUMMA ABHINAYA SRI",
        "dept": "CSM (A)",
        "inFinal153": true,
        "inAfternoon165": true,
        "isLeader": true
      },
      {
        "rollNo": "247Y1A0474",
        "name": "KALLEM JASMINE",
        "dept": "ECE (A)",
        "inFinal153": true,
        "inAfternoon165": true,
        "isLeader": false
      },
      {
        "rollNo": "247Y1A6612",
        "name": "KOPPISHETTY BHUMIKA SATYA",
        "dept": "CSM (A)",
        "inFinal153": true,
        "inAfternoon165": true,
        "isLeader": false
      },
      {
        "rollNo": "247Y1A6657",
        "name": "PERUGOLLA SUVARNA",
        "dept": "CSM (A)",
        "inFinal153": false,
        "inAfternoon165": true,
        "isLeader": false
      }
    ]
  },
  {
    "teamCode": "HS-7386",
    "teamName": "Team 365",
    "members": [
      {
        "rollNo": "247Y1A0205",
        "name": "Pothnak Deepshika",
        "dept": "EEE (A)",
        "inFinal153": true,
        "inAfternoon165": true,
        "isLeader": true
      },
      {
        "rollNo": "247Y1A0213",
        "name": "DANDE SAI SIDDHI",
        "dept": "EEE (A)",
        "inFinal153": true,
        "inAfternoon165": true,
        "isLeader": false
      }
    ]
  },
  {
    "teamCode": "HS-5308",
    "teamName": "TEAM APEX",
    "members": [
      {
        "rollNo": "247Y1A05U0",
        "name": "Sanhith Reddy",
        "dept": "CSE (C)",
        "inFinal153": true,
        "inAfternoon165": true,
        "isLeader": true
      },
      {
        "rollNo": "247Y1A05U4",
        "name": "Nalla shiva charan",
        "dept": "CSE (C)",
        "inFinal153": true,
        "inAfternoon165": true,
        "isLeader": false
      },
      {
        "rollNo": "257Y5A0525",
        "name": "Kantem Ruthik",
        "dept": "CSE (C)",
        "inFinal153": true,
        "inAfternoon165": true,
        "isLeader": false
      },
      {
        "rollNo": "257Y5A0526",
        "name": "Middela Akshith reddy",
        "dept": "CSE (C)",
        "inFinal153": true,
        "inAfternoon165": true,
        "isLeader": false
      }
    ]
  },
  {
    "teamCode": "HS-8494",
    "teamName": "Team Avengers",
    "members": [
      {
        "rollNo": "247Y1A6629",
        "name": "G Manoj Kumar",
        "dept": "CSM (A)",
        "inFinal153": true,
        "inAfternoon165": true,
        "isLeader": true
      },
      {
        "rollNo": "247Y1A6614",
        "name": "Tummari Hari Hara Nandan",
        "dept": "CSM (A)",
        "inFinal153": false,
        "inAfternoon165": true,
        "isLeader": false
      },
      {
        "rollNo": "247Y1A6644",
        "name": "Goutha Rohan",
        "dept": "CSM (A)",
        "inFinal153": true,
        "inAfternoon165": true,
        "isLeader": false
      },
      {
        "rollNo": "247Y1A6648",
        "name": "Tungana Sai Teja",
        "dept": "CSM (A)",
        "inFinal153": true,
        "inAfternoon165": true,
        "isLeader": false
      }
    ]
  },
  {
    "teamCode": "HS-5618",
    "teamName": "TEAM CODEX",
    "members": [
      {
        "rollNo": "247Y1A6615",
        "name": "HARI PRASAD",
        "dept": "CSM (A)",
        "inFinal153": true,
        "inAfternoon165": true,
        "isLeader": true
      },
      {
        "rollNo": "247Y1A6617",
        "name": "A Harshavardhan",
        "dept": "CSM (A)",
        "inFinal153": true,
        "inAfternoon165": false,
        "isLeader": false
      },
      {
        "rollNo": "247Y1A6623",
        "name": "B Karthik Kumar",
        "dept": "CSM (A)",
        "inFinal153": true,
        "inAfternoon165": false,
        "isLeader": false
      },
      {
        "rollNo": "247Y1A6624",
        "name": "C Kaushik Kumar",
        "dept": "CSM (A)",
        "inFinal153": true,
        "inAfternoon165": true,
        "isLeader": false
      },
      {
        "rollNo": "247Y1A6651",
        "name": "Shashiram",
        "dept": "CSM (A)",
        "inFinal153": true,
        "inAfternoon165": true,
        "isLeader": false
      },
      {
        "rollNo": "247Y1A6664",
        "name": "K Yugendhar",
        "dept": "CSM (A)",
        "inFinal153": true,
        "inAfternoon165": true,
        "isLeader": false
      }
    ]
  },
  {
    "teamCode": "HS-6233",
    "teamName": "Team Horror",
    "members": [
      {
        "rollNo": "247Y1A05C4",
        "name": "Ashwini Sathpally",
        "dept": "CSE (B)",
        "inFinal153": true,
        "inAfternoon165": true,
        "isLeader": true
      },
      {
        "rollNo": "247Y1A05C8",
        "name": "Dhana Laxmi",
        "dept": "CSE (B)",
        "inFinal153": true,
        "inAfternoon165": true,
        "isLeader": false
      },
      {
        "rollNo": "247Y1A05E6",
        "name": "Manaswini",
        "dept": "CSE (B)",
        "inFinal153": true,
        "inAfternoon165": true,
        "isLeader": false
      },
      {
        "rollNo": "257Y5A0513",
        "name": "Praharshitha",
        "dept": "CSE (C)",
        "inFinal153": true,
        "inAfternoon165": true,
        "isLeader": false
      }
    ]
  },
  {
    "teamCode": "HS-2573",
    "teamName": "team innovation",
    "members": [
      {
        "rollNo": "247Y1A05V4",
        "name": "varshika reddy",
        "dept": "CSE (C)",
        "inFinal153": true,
        "inAfternoon165": true,
        "isLeader": true
      },
      {
        "rollNo": "247Y1A05Q3",
        "name": "charan reddy",
        "dept": "CSE (C)",
        "inFinal153": true,
        "inAfternoon165": true,
        "isLeader": false
      },
      {
        "rollNo": "247Y1A05U6",
        "name": "siddhi ozha",
        "dept": "CSE (C)",
        "inFinal153": true,
        "inAfternoon165": true,
        "isLeader": false
      },
      {
        "rollNo": "247Y1A05U7",
        "name": "lavu sri chaitanya",
        "dept": "CSE (C)",
        "inFinal153": true,
        "inAfternoon165": true,
        "isLeader": false
      }
    ]
  },
  {
    "teamCode": "HS-2206",
    "teamName": "TEAM VISION",
    "members": [
      {
        "rollNo": "247Y1A6636",
        "name": "KOTHAGOLLA PALLAVI",
        "dept": "CSM (A)",
        "inFinal153": true,
        "inAfternoon165": true,
        "isLeader": true
      },
      {
        "rollNo": "247Y1A6604",
        "name": "gajjala advitha",
        "dept": "CSM (A)",
        "inFinal153": true,
        "inAfternoon165": true,
        "isLeader": false
      },
      {
        "rollNo": "247Y1A6616",
        "name": "MADIREDDY HARINI",
        "dept": "CSM (A)",
        "inFinal153": true,
        "inAfternoon165": true,
        "isLeader": false
      },
      {
        "rollNo": "247Y1A6658",
        "name": "JOHN TINA FLORIP",
        "dept": "CSM (A)",
        "inFinal153": false,
        "inAfternoon165": true,
        "isLeader": false
      }
    ]
  },
  {
    "teamCode": "HS-3366",
    "teamName": "TeamDoom",
    "members": [
      {
        "rollNo": "257Y1A05W3",
        "name": "Karthik",
        "dept": "CSE (E)",
        "inFinal153": true,
        "inAfternoon165": false,
        "isLeader": true
      },
      {
        "rollNo": "257Y1A05V3",
        "name": "Neeradi Hrushikesh",
        "dept": "CSE (E)",
        "inFinal153": true,
        "inAfternoon165": false,
        "isLeader": false
      },
      {
        "rollNo": "257Y1A05V6",
        "name": "Palati Vishnu Vardhan",
        "dept": "CSE (E)",
        "inFinal153": true,
        "inAfternoon165": true,
        "isLeader": false
      },
      {
        "rollNo": "257Y1A05W5",
        "name": "Shaurya Nair",
        "dept": "CSE (E)",
        "inFinal153": true,
        "inAfternoon165": false,
        "isLeader": false
      }
    ]
  },
  {
    "teamCode": "HS-1166",
    "teamName": "Technova",
    "members": [
      {
        "rollNo": "257Y5A0528",
        "name": "Sheeza Tasneem",
        "dept": "CSE",
        "inFinal153": true,
        "inAfternoon165": true,
        "isLeader": true
      },
      {
        "rollNo": "247Y1A05Q2",
        "name": "G.chandana",
        "dept": "CSE",
        "inFinal153": true,
        "inAfternoon165": true,
        "isLeader": false
      }
    ]
  },
  {
    "teamCode": "HS-3464",
    "teamName": "ThinkSync",
    "members": [
      {
        "rollNo": "247Y1A0212",
        "name": "PURANAM SAHITHYA",
        "dept": "EEE (A)",
        "inFinal153": true,
        "inAfternoon165": true,
        "isLeader": true
      },
      {
        "rollNo": "247Y1A0202",
        "name": "AKULA AKSHAYA",
        "dept": "EEE (A)",
        "inFinal153": true,
        "inAfternoon165": true,
        "isLeader": false
      },
      {
        "rollNo": "257Y5A0209",
        "name": "P chatrapathi",
        "dept": "EEE (A)",
        "inFinal153": true,
        "inAfternoon165": true,
        "isLeader": false
      },
      {
        "rollNo": "257Y5A0210",
        "name": "Paramala saketh",
        "dept": "EEE (A)",
        "inFinal153": true,
        "inAfternoon165": true,
        "isLeader": false
      },
      {
        "rollNo": "257Y5A0211",
        "name": "S.Saikiran",
        "dept": "EEE (A)",
        "inFinal153": true,
        "inAfternoon165": true,
        "isLeader": false
      }
    ]
  },
  {
    "teamCode": "HS-9990",
    "teamName": "Thunderbolts",
    "members": [
      {
        "rollNo": "247Y1A6683",
        "name": "Harshith Ushakoyala",
        "dept": "CSM (A)",
        "inFinal153": true,
        "inAfternoon165": true,
        "isLeader": true
      },
      {
        "rollNo": "247Y1A6688",
        "name": "Lohith Kumar Kale",
        "dept": "CSM (A)",
        "inFinal153": true,
        "inAfternoon165": true,
        "isLeader": false
      }
    ]
  },
  {
    "teamCode": "HS-5963",
    "teamName": "Tri-Core",
    "members": [
      {
        "rollNo": "247Y1A0401",
        "name": "Nelapatla Abhiram",
        "dept": "ECE (A)",
        "inFinal153": false,
        "inAfternoon165": true,
        "isLeader": true
      },
      {
        "rollNo": "247Y1A0411",
        "name": "Chandu murishetti",
        "dept": "ECE (A)",
        "inFinal153": false,
        "inAfternoon165": true,
        "isLeader": false
      },
      {
        "rollNo": "247Y1A0432",
        "name": "Kimidi Rakesh",
        "dept": "ECE (A)",
        "inFinal153": false,
        "inAfternoon165": true,
        "isLeader": false
      },
      {
        "rollNo": "247Y1A0446",
        "name": "M Siddu",
        "dept": "ECE (A)",
        "inFinal153": false,
        "inAfternoon165": true,
        "isLeader": false
      }
    ]
  },
  {
    "teamCode": "HS-5459",
    "teamName": "TriNova",
    "members": [
      {
        "rollNo": "257Y5A0511",
        "name": "Votarikari Keerthi Prasanna",
        "dept": "CSE",
        "inFinal153": true,
        "inAfternoon165": true,
        "isLeader": true
      },
      {
        "rollNo": "257Y5A0503",
        "name": "E.Rohit",
        "dept": "CSE",
        "inFinal153": true,
        "inAfternoon165": true,
        "isLeader": false
      },
      {
        "rollNo": "257Y5A0505",
        "name": "Kowlampeta Bhuvaneshwari",
        "dept": "CSE",
        "inFinal153": true,
        "inAfternoon165": true,
        "isLeader": false
      },
      {
        "rollNo": "257Y5A0510",
        "name": "Veeravalli Priya Harshitha",
        "dept": "CSE",
        "inFinal153": true,
        "inAfternoon165": true,
        "isLeader": false
      }
    ]
  },
  {
    "teamCode": "HS-9932",
    "teamName": "Vibe builders",
    "members": [
      {
        "rollNo": "257Y5A0524",
        "name": "Vinay Siddam",
        "dept": "CSE (C)",
        "inFinal153": true,
        "inAfternoon165": true,
        "isLeader": true
      },
      {
        "rollNo": "247Y1A05N5",
        "name": "Shamirpet vaishnavi",
        "dept": "CSE (C)",
        "inFinal153": true,
        "inAfternoon165": true,
        "isLeader": false
      },
      {
        "rollNo": "247Y1A67A8",
        "name": "Harini",
        "dept": "CSD (B)",
        "inFinal153": true,
        "inAfternoon165": true,
        "isLeader": false
      },
      {
        "rollNo": "257Y5A0522",
        "name": "Guduru Shivaram",
        "dept": "CSE (C)",
        "inFinal153": true,
        "inAfternoon165": true,
        "isLeader": false
      },
      {
        "rollNo": "257Y5A0523",
        "name": "Tharun",
        "dept": "CSE (C)",
        "inFinal153": true,
        "inAfternoon165": true,
        "isLeader": false
      }
    ]
  },
  {
    "teamCode": "HS-7811",
    "teamName": "Vision-Quest",
    "members": [
      {
        "rollNo": "247Y1A6602",
        "name": "Abhilash Reddy Yeruva",
        "dept": "CSM (A)",
        "inFinal153": true,
        "inAfternoon165": true,
        "isLeader": true
      },
      {
        "rollNo": "247Y1A0488",
        "name": "V Raghavendra",
        "dept": "CSM (A)",
        "inFinal153": false,
        "inAfternoon165": true,
        "isLeader": false
      },
      {
        "rollNo": "247Y1A6625",
        "name": "SAJJA KRISHNA PRANAV",
        "dept": "CSM (A)",
        "inFinal153": true,
        "inAfternoon165": true,
        "isLeader": false
      },
      {
        "rollNo": "247Y1A6640",
        "name": "KARLA RAGHAVENDRA",
        "dept": "CSM (A)",
        "inFinal153": true,
        "inAfternoon165": true,
        "isLeader": false
      },
      {
        "rollNo": "247Y1A6643",
        "name": "KANTHETI RAHUL KRISHNA",
        "dept": "CSM (A)",
        "inFinal153": true,
        "inAfternoon165": true,
        "isLeader": false
      }
    ]
  },
  {
    "teamCode": "HS-2392",
    "teamName": "Wildcards",
    "members": [
      {
        "rollNo": "247Y1A05L5",
        "name": "BODA RAVIKANTH",
        "dept": "CSE (B)",
        "inFinal153": true,
        "inAfternoon165": true,
        "isLeader": true
      },
      {
        "rollNo": "247Y1A05J2",
        "name": "Gudur Bhaskar Reddy",
        "dept": "CSE (B)",
        "inFinal153": true,
        "inAfternoon165": true,
        "isLeader": false
      },
      {
        "rollNo": "247Y1A05K4",
        "name": "Gurram Mani Chandra",
        "dept": "CSE (B)",
        "inFinal153": true,
        "inAfternoon165": true,
        "isLeader": false
      },
      {
        "rollNo": "247Y1A05M0",
        "name": "Nama Sahith Kumar",
        "dept": "CSE (B)",
        "inFinal153": true,
        "inAfternoon165": true,
        "isLeader": false
      }
    ]
  },
  {
    "teamCode": "HS-9948",
    "teamName": "ZeroToOne",
    "members": [
      {
        "rollNo": "247Y1A05K1",
        "name": "Lekha Ruthwik K",
        "dept": "CSE (D)",
        "inFinal153": true,
        "inAfternoon165": true,
        "isLeader": true
      },
      {
        "rollNo": "247Y1A05J6",
        "name": "Kiran Kumar B",
        "dept": "CSE (B)",
        "inFinal153": true,
        "inAfternoon165": true,
        "isLeader": false
      },
      {
        "rollNo": "247Y1A05P2",
        "name": "Zunaira Annam",
        "dept": "CSE (C)",
        "inFinal153": true,
        "inAfternoon165": true,
        "isLeader": false
      }
    ]
  },
  {
    "teamCode": "INDIVIDUAL",
    "teamName": "Individual Presentees",
    "members": [
      {
        "rollNo": "257Y5A0501",
        "name": "Rakesh",
        "dept": "CSE (C)",
        "inFinal153": true,
        "inAfternoon165": true,
        "isLeader": false
      }
    ]
  }
];

export const PRESENT_TEAMS_BY_CODE: Record<string, EligibleTeam> = Object.fromEntries(
  PRESENT_TEAMS_ROSTER.map((t) => [t.teamCode.toUpperCase(), t]),
);

export function normalizeTeamCodeInput(raw: string): string {
  const clean = raw.trim().toUpperCase().replace(/\s+/g, '');
  if (!clean) return '';
  if (/^\d{4}$/.test(clean)) return `HS-${clean}`;
  if (clean.startsWith('HS') && !clean.startsWith('HS-')) {
    return `HS-${clean.slice(2)}`;
  }
  return clean;
}

export function findEligibleTeamByCode(raw: string): EligibleTeam | null {
  const normalized = normalizeTeamCodeInput(raw);
  if (!normalized) return null;
  if (PRESENT_TEAMS_BY_CODE[normalized]) return PRESENT_TEAMS_BY_CODE[normalized];
  const digits = normalized.replace(/^HS-/, '');
  return PRESENT_TEAMS_BY_CODE[`HS-${digits}`] ?? null;
}
