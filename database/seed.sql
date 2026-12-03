-- Seed mínima de leitos (espelha a seed do protótipo em docs/app.js)
INSERT INTO leitos (id, ala, quarto) VALUES
 ('F1-1','Feminina','Quarto F1'),('F1-2','Feminina','Quarto F1'),('F1-3','Feminina','Quarto F1'),('F1-4','Feminina','Quarto F1'),
 ('M1-1','Masculina','Quarto M1'),('M1-2','Masculina','Quarto M1'),('M1-3','Masculina','Quarto M1'),('M1-4','Masculina','Quarto M1'),
 ('C1-1','Casal/Família','Quarto Colonial C1'),('C1-2','Casal/Família','Quarto Colonial C1')
ON CONFLICT (id) DO NOTHING;
