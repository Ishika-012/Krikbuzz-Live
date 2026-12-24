const TEAMS = {
  IND: {
    name: "IND",
    batters: [
      { name: "Rohit Sharma", battingRating: 5, bowlingRating: 1 },
      { name: "Virat Kohli", battingRating: 5, bowlingRating: 1 },
      { name: "Suryakumar Yadav", battingRating: 5, bowlingRating: 1 },
      { name: "KL Rahul", battingRating: 4, bowlingRating: 1 },
      { name: "Hardik Pandya", battingRating: 4, bowlingRating: 3 },
      { name: "Ravindra Jadeja", battingRating: 3, bowlingRating: 4 },
      { name: "Rishabh Pant", battingRating: 4, bowlingRating: 1 },
      { name: "Axar Patel", battingRating: 3, bowlingRating: 4 },
      { name: "Jasprit Bumrah", battingRating: 1, bowlingRating: 5 },
      { name: "Mohammed Shami", battingRating: 1, bowlingRating: 4 },
      { name: "Arshdeep Singh", battingRating: 1, bowlingRating: 4 },
    ],
    bowlers: [
      { name: "Jasprit Bumrah", battingRating: 1, bowlingRating: 5 },
      { name: "Arshdeep Singh", battingRating: 1, bowlingRating: 4 },
      { name: "Hardik Pandya", battingRating: 4, bowlingRating: 3 },
      { name: "Ravindra Jadeja", battingRating: 3, bowlingRating: 4 },
      { name: "Mohammed Shami", battingRating: 1, bowlingRating: 4 },
    ],
  },
  AUS: {
    name: "AUS",
    batters: [
      { name: "David Warner", battingRating: 5, bowlingRating: 1 },
      { name: "Travis Head", battingRating: 5, bowlingRating: 2 },
      { name: "Mitchell Marsh", battingRating: 4, bowlingRating: 2 },
      { name: "Steve Smith", battingRating: 4, bowlingRating: 1 },
      { name: "Glenn Maxwell", battingRating: 4, bowlingRating: 3 },
      { name: "Marcus Stoinis", battingRating: 3, bowlingRating: 3 },
      { name: "Josh Inglis", battingRating: 3, bowlingRating: 1 },
      { name: "Pat Cummins", battingRating: 2, bowlingRating: 5 },
      { name: "Mitchell Starc", battingRating: 2, bowlingRating: 4 },
      { name: "Adam Zampa", battingRating: 1, bowlingRating: 4 },
      { name: "Josh Hazlewood", battingRating: 1, bowlingRating: 4 },
    ],
    bowlers: [
      { name: "Pat Cummins", battingRating: 2, bowlingRating: 5 },
      { name: "Mitchell Starc", battingRating: 2, bowlingRating: 4 },
      { name: "Josh Hazlewood", battingRating: 1, bowlingRating: 4 },
      { name: "Adam Zampa", battingRating: 1, bowlingRating: 4 },
      { name: "Glenn Maxwell", battingRating: 4, bowlingRating: 2 },
    ],
  },
};

function getTeamLineup(teamKey) {
  return TEAMS[teamKey] || TEAMS.IND;
}

module.exports = {
  TEAMS,
  getTeamLineup,
};
