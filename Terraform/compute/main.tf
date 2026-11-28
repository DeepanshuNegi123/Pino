provider "aws" {

  region = var.aws_region

}


resource "aws_instance" "web_server"{
count = 2

ami = var.ami_id
instance_type = var.instance_type
key_name = var.key_name
vpc_security_group_ids = [aws_security_group.connection.id]




tags = {

 name = count.index == 0 ? "pioneer-nagios" : "pioneer-app"

}

}

data "http" "my_ip"{

 url = "https://checkip.amazonaws.com"

}

output "nagios_public_ip" {

  value = aws_instance.web_server[0].public_ip


}

output "app_public_ip" {

  value = aws_instance.web_server[1].public_ip

}
